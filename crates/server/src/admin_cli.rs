use rustsurvey_server::{
    database::is_memory_database,
    settings::Settings,
    storage::StorageConfiguration,
    workspace::{PasswordPolicy, WorkspaceState, bootstrap_admin},
};
use std::{
    env,
    error::Error,
    io::{self, BufRead, BufReader, IsTerminal, Read},
    path::Path,
};

pub(super) const USAGE: &str = "Usage :\n  rustsurvey-server\n  rustsurvey-server admin create [identifiant]\n\nLa commande admin create lit une ligne de mot de passe sur l’entrée standard.\nSur un terminal Bash, utiliser le script du paquet ./create-admin.sh pour la saisir sans écho.";
const MAX_PASSWORD_BYTES: usize = 1024;

pub(super) enum Command {
    Serve,
    Help,
    Create { username: Option<String> },
}

pub(super) fn parse() -> io::Result<Command> {
    let arguments = env::args_os()
        .skip(1)
        .map(|argument| argument.into_string().map_err(|_| invalid_usage()))
        .collect::<io::Result<Vec<_>>>()?;
    let parts: Vec<_> = arguments.iter().map(String::as_str).collect();
    match parts.as_slice() {
        [] => Ok(Command::Serve),
        ["--help" | "-h"] | ["admin", "create", "--help" | "-h"] => Ok(Command::Help),
        ["admin", "create"] => Ok(Command::Create { username: None }),
        ["admin", "create", username] if !username.starts_with("--") => Ok(Command::Create {
            username: Some((*username).to_owned()),
        }),
        _ => Err(invalid_usage()),
    }
}

fn invalid_usage() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, USAGE)
}

fn read_password(input: impl Read) -> io::Result<String> {
    let mut line = String::new();
    let mut reader = BufReader::new(input.take((MAX_PASSWORD_BYTES + 3) as u64));
    reader.read_line(&mut line)?;
    if line.ends_with('\n') {
        line.pop();
        if line.ends_with('\r') {
            line.pop();
        }
    }
    if line.len() > MAX_PASSWORD_BYTES {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "Le mot de passe administrateur est limité à 1024 octets.",
        ));
    }
    Ok(line)
}

pub(super) async fn create(
    settings: &Settings,
    username: Option<String>,
) -> Result<(), Box<dyn Error>> {
    let input = io::stdin();
    if input.is_terminal() {
        return Err(invalid_usage().into());
    }
    let password = read_password(input.lock())?;
    let username = match username {
        Some(username) => username,
        None => settings.value_or("ADMIN_USERNAME", "admin")?,
    };
    let policy = PasswordPolicy::from_development_flag(
        settings.boolean("DEV_ALLOW_WEAK_PASSWORDS", false)?,
    )?;
    let storage = StorageConfiguration::read(settings)?;
    let url = storage.database_url(Path::new(".")).await?;
    if is_memory_database(&url) {
        return Err(io::Error::other("La création du compte exige une base persistante.").into());
    }
    let database = super::open_database(url).await?;
    let state = WorkspaceState::new(database.clone(), true);
    let created = bootstrap_admin(&state, &username, &password, policy).await?;
    drop(state);
    database
        .close()
        .await
        .map_err(|_| io::Error::other("cannot close database"))?;
    if !created {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "Le compte administrateur existe déjà.",
        )
        .into());
    }
    println!("Compte administrateur créé.");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{MAX_PASSWORD_BYTES, read_password};

    #[test]
    fn test_password_reader_should_remove_only_the_line_ending() {
        assert_eq!(
            read_password(&b"  synthetic password  \r\n"[..]).unwrap(),
            "  synthetic password  "
        );
    }

    #[test]
    fn test_password_reader_should_refuse_an_oversized_value() {
        let too_long = "x".repeat(MAX_PASSWORD_BYTES + 1);
        let error = read_password(too_long.as_bytes()).unwrap_err();
        assert_eq!(error.kind(), std::io::ErrorKind::InvalidInput);
        assert!(error.to_string().contains("1024 octets"));
    }
}

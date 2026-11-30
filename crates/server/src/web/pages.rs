pub(super) fn is_page_path(path: &str) -> bool {
    if matches!(
        path,
        "/" | "/import" | "/admin" | "/admin/new" | "/admin/import" | "/responses"
    ) {
        return true;
    }
    let Some((section, rest)) = path.strip_prefix('/').and_then(|path| path.split_once('/')) else {
        return false;
    };
    match section {
        "admin" => rest.strip_prefix("edit/").is_some_and(is_id),
        "runs" => is_id(rest),
        "studies" => match rest.split_once("/revisions/") {
            Some((id, revision)) => is_id(id) && is_revision(revision),
            None => is_id(rest),
        },
        _ => false,
    }
}

fn is_id(value: &str) -> bool {
    value.len() == 36 && uuid::Uuid::try_parse(value).is_ok_and(|id| id.to_string() == value)
}

fn is_revision(value: &str) -> bool {
    (1..=9).contains(&value.len())
        && !value.starts_with('0')
        && value.bytes().all(|byte| byte.is_ascii_digit())
}

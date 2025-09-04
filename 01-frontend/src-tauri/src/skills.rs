use std::path::PathBuf;

#[tauri::command]
pub async fn list_skills() -> Result<Vec<String>, String> {
    let skills_dir = PathBuf::from("/home/jamie/jamie/jamie_01/01/software/skills");
    let mut skills = Vec::new();

    if let Ok(entries) = std::fs::read_dir(&skills_dir) {
        for entry in entries.flatten() {
            if let Some(file_name) = entry.file_name().to_str() {
                if file_name.ends_with(".py") {
                    skills.push(file_name.to_string());
                }
            }
        }
    }

    Ok(skills)
}
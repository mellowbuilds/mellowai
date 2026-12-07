use keyring::Entry;

const KEYRING_SERVICE: &str = "com.mellowai.desktop";

fn credential_entry(provider: &str) -> Result<Entry, String> {
    if provider.trim().is_empty() || provider.len() > 128 {
        return Err("Choose a valid provider name.".to_string());
    }
    Entry::new(KEYRING_SERVICE, provider).map_err(|error| format!("Could not access Windows Credential Manager: {error}"))
}

#[tauri::command]
fn set_api_key(provider: String, secret: String) -> Result<(), String> {
    let value = secret.trim();
    if value.is_empty() || value.len() > 8192 {
        return Err("Enter a valid API key.".to_string());
    }
    credential_entry(&provider)?.set_password(value).map_err(|error| format!("Could not save the key securely: {error}"))
}

#[tauri::command]
fn delete_api_key(provider: String) -> Result<(), String> {
    match credential_entry(&provider)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(format!("Could not remove the saved key: {error}")),
    }
}

#[tauri::command]
fn has_api_key(provider: String) -> Result<bool, String> {
    match credential_entry(&provider)?.get_password() {
        Ok(_) => Ok(true),
        Err(keyring::Error::NoEntry) => Ok(false),
        Err(error) => Err(format!("Could not check the saved key: {error}")),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![set_api_key, delete_api_key, has_api_key])
        .run(tauri::generate_context!())
        .expect("Mellow AI desktop runtime failed");
}

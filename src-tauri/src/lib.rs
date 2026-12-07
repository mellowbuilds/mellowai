use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

const OLLAMA_URL: &str = "http://127.0.0.1:11434";

#[derive(Debug, Serialize)]
struct OllamaInfo {
    version: String,
    models: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct ChatMessage {
    role: String,
    content: String,
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(Duration::from_secs(300))
        .build()
        .map_err(|error| format!("Could not prepare the local AI connection: {error}"))
}

async fn get_ollama_json(path: &str) -> Result<Value, String> {
    let response = client()?
        .get(format!("{OLLAMA_URL}{path}"))
        .send()
        .await
        .map_err(|_| "Ollama is not running. Install and open Ollama, then try again.".to_string())?;

    if !response.status().is_success() {
        return Err(format!("Ollama returned an error ({})", response.status()));
    }

    response
        .json::<Value>()
        .await
        .map_err(|error| format!("Could not read Ollama's response: {error}"))
}

#[tauri::command]
async fn ollama_info() -> Result<OllamaInfo, String> {
    let version = get_ollama_json("/api/version").await?;
    let tags = get_ollama_json("/api/tags").await?;
    let models = tags
        .get("models")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(|item| item.get("name").and_then(Value::as_str).map(str::to_string))
                .collect()
        })
        .unwrap_or_default();

    Ok(OllamaInfo {
        version: version
            .get("version")
            .and_then(Value::as_str)
            .unwrap_or("unknown")
            .to_string(),
        models,
    })
}

#[tauri::command]
async fn ollama_chat(
    model: String,
    messages: Vec<ChatMessage>,
    system: Option<String>,
) -> Result<String, String> {
    if model.trim().is_empty() || model.len() > 200 {
        return Err("Choose an installed Ollama model in Settings → Local AI.".to_string());
    }
    if messages.is_empty() || messages.len() > 200 {
        return Err("This conversation is too long for the local request.".to_string());
    }

    let mut ollama_messages = Vec::with_capacity(messages.len() + 1);
    if let Some(system_prompt) = system.filter(|value| !value.trim().is_empty()) {
        ollama_messages.push(json!({ "role": "system", "content": system_prompt }));
    }
    for message in messages {
        let role = match message.role.as_str() {
            "user" => "user",
            "assistant" => "assistant",
            _ => return Err("This conversation contains an unsupported message role.".to_string()),
        };
        ollama_messages.push(json!({ "role": role, "content": message.content }));
    }

    let response = client()?
        .post(format!("{OLLAMA_URL}/api/chat"))
        .json(&json!({
            "model": model,
            "messages": ollama_messages,
            "stream": false
        }))
        .send()
        .await
        .map_err(|_| "Ollama is not running. Install and open Ollama, then try again.".to_string())?;

    let status = response.status();
    let body = response
        .json::<Value>()
        .await
        .map_err(|error| format!("Could not read Ollama's response: {error}"))?;

    if !status.is_success() {
        let message = body
            .get("error")
            .and_then(Value::as_str)
            .unwrap_or("Ollama could not complete this request.");
        return Err(if message.contains("not found") {
            "That model isn't installed yet. Open Settings → Local AI and follow the model setup steps.".to_string()
        } else {
            message.to_string()
        });
    }

    body.get("message")
        .and_then(|message| message.get("content"))
        .and_then(Value::as_str)
        .map(str::to_string)
        .ok_or_else(|| "Ollama returned an empty response. Please try again.".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![ollama_info, ollama_chat])
        .run(tauri::generate_context!())
        .expect("Mellow AI desktop runtime failed");
}

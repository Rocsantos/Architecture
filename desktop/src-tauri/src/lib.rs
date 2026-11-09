use std::fs;
use std::path::{Component, PathBuf};

mod arquivos;

/// Valida o diretório base configurado pelo administrador:
/// precisa ser absoluto (ex.: `D:\Docs` ou `\\servidor\pasta`) e não pode conter `..`.
pub(crate) fn validar_diretorio_base(base_dir: &str) -> Result<PathBuf, String> {
    let base = base_dir.trim();
    if base.is_empty() {
        return Err("O diretório de armazenamento de documentos não está configurado.".into());
    }

    let caminho = PathBuf::from(base);
    if !caminho.is_absolute() {
        return Err(format!(
            "O diretório de armazenamento deve ser um caminho absoluto ou UNC: {}",
            base
        ));
    }
    if caminho.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err("O diretório de armazenamento não pode conter '..'.".into());
    }
    Ok(caminho)
}

/// Verifica se o diretório existe e está acessível (usado antes de salvar a configuração)
#[tauri::command]
async fn verificar_diretorio(caminho: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = validar_diretorio_base(&caminho)?;
        if dir.is_dir() {
            Ok(dir.to_string_lossy().to_string())
        } else {
            Err(format!("Diretório não encontrado ou inacessível: {}", dir.display()))
        }
    })
    .await
    .map_err(|e| format!("Erro na execução assíncrona do Rust: {}", e))?
}

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// Salva arquivos físicos (fotos, PDFs) no diretório configurado (local ou UNC):
/// <base_dir>\<subpasta_cliente>\<nome_arquivo>
#[tauri::command]
async fn salvar_documento_rede_unc(
    base_dir: String,
    subpasta_cliente: String,
    nome_arquivo: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // Sanitiza os nomes para evitar path traversal ou caracteres ilegais
        let pasta_limpa = subpasta_cliente
            .trim()
            .replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
        
        let dir_destino = validar_diretorio_base(&base_dir)?.join(pasta_limpa);

        // Cria o diretório no compartilhamento de rede caso ainda não exista
        if let Err(err) = fs::create_dir_all(&dir_destino) {
            return Err(format!(
                "Falha ao criar diretório na rede UNC: {}. Detalhe: {}",
                dir_destino.display(),
                err
            ));
        }

        let nome_limpo = nome_arquivo
            .trim()
            .replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
        
        let caminho_final = dir_destino.join(nome_limpo);

        // Grava fisicamente os bytes do documento na rede
        if let Err(err) = fs::write(&caminho_final, &bytes) {
            return Err(format!(
                "Falha ao salvar arquivo no caminho UNC: {}. Detalhe: {}",
                caminho_final.display(),
                err
            ));
        }

        Ok(caminho_final.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| format!("Erro na execução assíncrona do Rust: {}", e))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            salvar_documento_rede_unc,
            verificar_diretorio,
            arquivos::abrir_arquivo
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

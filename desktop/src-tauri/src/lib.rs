use std::fs;
use std::path::PathBuf;

const REDE_CLIENTES_BASE: &str = r"\\Ryzen-7-1700\solution\.vital\Clientes";

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// Salva arquivos físicos (fotos, PDFs) no compartilhamento de rede UNC
/// \\Ryzen-7-1700\solution\.vital\Clientes\<subpasta_cliente>\<nome_arquivo>
#[tauri::command]
async fn salvar_documento_rede_unc(
    subpasta_cliente: String,
    nome_arquivo: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // Sanitiza os nomes para evitar path traversal ou caracteres ilegais
        let pasta_limpa = subpasta_cliente
            .trim()
            .replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_");
        
        let dir_destino = PathBuf::from(REDE_CLIENTES_BASE).join(pasta_limpa);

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
        .invoke_handler(tauri::generate_handler![greet, salvar_documento_rede_unc])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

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

/// Troca por `_` os caracteres que o Windows não aceita num nome de pasta ou arquivo,
/// inclusive as barras: cada segmento vira um nome só, sem subir nem descer pastas.
fn limpar_nome(nome: &str) -> String {
    nome.trim().replace(['/', '\\', ':', '*', '?', '"', '<', '>', '|'], "_")
}

/// Pasta de destino: <base_dir>\<subpasta_cliente>\<subpastas...> (ADR 014).
/// Cada segmento é sanitizado; segmento vazio, "." ou ".." é recusado.
fn pasta_de_destino(base_dir: &str, subpasta_cliente: &str, subpastas: &[String]) -> Result<PathBuf, String> {
    let base = validar_diretorio_base(base_dir)?;
    let mut destino = base.clone();
    for segmento in std::iter::once(subpasta_cliente).chain(subpastas.iter().map(String::as_str)) {
        let limpo = limpar_nome(segmento);
        if limpo.is_empty() || limpo == "." || limpo == ".." {
            return Err(format!("Nome de pasta inválido: '{}'.", segmento));
        }
        destino.push(limpo);
    }
    if !destino.starts_with(&base) {
        return Err(format!("A pasta {} fica fora do diretório de documentos.", destino.display()));
    }
    Ok(destino)
}

/// Salva arquivos físicos (fotos, PDFs) no diretório configurado (local ou UNC):
/// <base_dir>\<subpasta_cliente>\[<subpastas>\]<nome_arquivo>.
/// `subpastas` é opcional: os documentos da OS vão em `Servicos\<id> - <projeto>` (ADR 014).
#[tauri::command]
async fn salvar_documento_rede_unc(
    base_dir: String,
    subpasta_cliente: String,
    subpastas: Option<Vec<String>>,
    nome_arquivo: String,
    bytes: Vec<u8>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // Sanitiza os nomes para evitar path traversal ou caracteres ilegais
        let dir_destino = pasta_de_destino(&base_dir, &subpasta_cliente, &subpastas.unwrap_or_default())?;

        // Cria o diretório no compartilhamento de rede caso ainda não exista
        if let Err(err) = fs::create_dir_all(&dir_destino) {
            return Err(format!(
                "Falha ao criar diretório na rede UNC: {}. Detalhe: {}",
                dir_destino.display(),
                err
            ));
        }

        let nome_limpo = limpar_nome(&nome_arquivo);
        if nome_limpo.is_empty() {
            return Err("O nome do arquivo está vazio.".into());
        }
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

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> String {
        std::env::temp_dir().join("arch_testes_destino").to_string_lossy().to_string()
    }

    fn segmentos(caminho: &PathBuf) -> Vec<String> {
        caminho
            .strip_prefix(base())
            .unwrap()
            .components()
            .map(|c| c.as_os_str().to_string_lossy().to_string())
            .collect()
    }

    #[test]
    fn monta_a_pasta_do_projeto_dentro_da_pasta_do_cliente() {
        let subpastas = vec!["Servicos".to_string(), "12 - Reforma da casa".to_string()];
        let destino = pasta_de_destino(&base(), "42 - Maria", &subpastas).unwrap();
        assert_eq!(segmentos(&destino), ["42 - Maria", "Servicos", "12 - Reforma da casa"]);
    }

    #[test]
    fn sem_subpastas_continua_na_pasta_do_cliente() {
        let destino = pasta_de_destino(&base(), "42 - Maria", &[]).unwrap();
        assert_eq!(segmentos(&destino), ["42 - Maria"]);
    }

    #[test]
    fn barras_e_caracteres_proibidos_viram_um_nome_so() {
        let subpastas = vec!["Servicos".to_string(), r"12 - Casa\Anexo: A/B?".to_string()];
        let destino = pasta_de_destino(&base(), "42 - Maria", &subpastas).unwrap();
        assert_eq!(segmentos(&destino), ["42 - Maria", "Servicos", "12 - Casa_Anexo_ A_B_"]);
    }

    #[test]
    fn recusa_segmento_vazio_ponto_ou_pasta_pai() {
        for ruim in ["", "  ", ".", ".."] {
            let subpastas = vec!["Servicos".to_string(), ruim.to_string()];
            assert!(pasta_de_destino(&base(), "42 - Maria", &subpastas).is_err(), "'{}'", ruim);
        }
        assert!(pasta_de_destino(&base(), "..", &[]).is_err());
    }

    #[test]
    fn recusa_base_relativa() {
        assert!(pasta_de_destino("documentos", "42 - Maria", &[]).is_err());
    }
}

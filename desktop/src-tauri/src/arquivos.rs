//! Comandos de arquivo dentro do diretório de documentos configurado (local ou UNC).

use std::path::{Component, Path, PathBuf};

use tauri_plugin_opener::OpenerExt;

use crate::validar_diretorio_base;

/// Extensões que o sistema executaria em vez de abrir para leitura.
const EXTENSOES_EXECUTAVEIS: [&str; 8] = ["exe", "bat", "cmd", "ps1", "vbs", "msi", "lnk", "scr"];

/// Compara os componentes sem diferenciar maiúsculas, como o Windows faz com os caminhos.
fn dentro_da_base(base: &Path, arquivo: &Path) -> bool {
    let normalizar = |caminho: &Path| -> Vec<String> {
        caminho
            .components()
            .map(|c| c.as_os_str().to_string_lossy().to_lowercase())
            .collect()
    };
    let (base, arquivo) = (normalizar(base), normalizar(arquivo));
    arquivo.len() > base.len() && arquivo.starts_with(&base)
}

/// Valida o arquivo antes de abrir: caminho absoluto, sem `..`, dentro da base e sem extensão executável.
pub(crate) fn validar_arquivo_para_abrir(base_dir: &str, caminho: &str) -> Result<PathBuf, String> {
    let base = validar_diretorio_base(base_dir)?;
    let arquivo = PathBuf::from(caminho.trim());

    if !arquivo.is_absolute() {
        return Err(format!("O caminho do arquivo precisa ser absoluto: {}", arquivo.display()));
    }
    if arquivo.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err("O caminho do arquivo não pode conter '..'.".into());
    }
    if !dentro_da_base(&base, &arquivo) {
        return Err(format!(
            "O arquivo está fora da pasta de documentos configurada ({}): {}",
            base.display(),
            arquivo.display()
        ));
    }

    let extensao = arquivo
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    if EXTENSOES_EXECUTAVEIS.contains(&extensao.as_str()) {
        return Err(format!("Por segurança, arquivos .{} não são abertos pelo sistema.", extensao));
    }
    Ok(arquivo)
}

/// Abre o arquivo com o aplicativo padrão do Windows (ex.: o leitor de PDF), pelo tauri-plugin-opener.
#[tauri::command]
pub async fn abrir_arquivo(app: tauri::AppHandle, base_dir: String, caminho: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let arquivo = validar_arquivo_para_abrir(&base_dir, &caminho)?;
        if !arquivo.is_file() {
            return Err(format!("Arquivo não encontrado ou inacessível: {}", arquivo.display()));
        }
        app.opener()
            .open_path(arquivo.to_string_lossy(), None::<&str>)
            .map_err(|e| format!("Não foi possível abrir o arquivo {}. Detalhe: {}", arquivo.display(), e))
    })
    .await
    .map_err(|e| format!("Erro na execução assíncrona do Rust: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn base() -> PathBuf {
        std::env::temp_dir().join("arch_testes_arquivos")
    }

    fn texto(caminho: &Path) -> String {
        caminho.to_string_lossy().to_string()
    }

    #[test]
    fn aceita_arquivo_dentro_da_base() {
        let arquivo = base().join("42 - Maria").join("Contrato 7 - versao 1.pdf");
        assert_eq!(validar_arquivo_para_abrir(&texto(&base()), &texto(&arquivo)), Ok(arquivo));
    }

    #[test]
    fn ignora_maiusculas_ao_comparar_com_a_base() {
        let arquivo = base().join("contrato.pdf");
        let base_maiuscula = texto(&base()).to_uppercase();
        assert!(validar_arquivo_para_abrir(&base_maiuscula, &texto(&arquivo)).is_ok());
    }

    #[test]
    fn recusa_caminho_com_pasta_pai() {
        let arquivo = format!("{}{}..{}segredo.pdf", texto(&base()), std::path::MAIN_SEPARATOR, std::path::MAIN_SEPARATOR);
        assert!(validar_arquivo_para_abrir(&texto(&base()), &arquivo).is_err());
    }

    #[test]
    fn recusa_arquivo_fora_da_base() {
        let fora = std::env::temp_dir().join("outra_pasta").join("contrato.pdf");
        assert!(validar_arquivo_para_abrir(&texto(&base()), &texto(&fora)).is_err());
    }

    #[test]
    fn recusa_a_propria_base_e_pasta_com_prefixo_parecido() {
        assert!(validar_arquivo_para_abrir(&texto(&base()), &texto(&base())).is_err());
        let vizinha = format!("{}_extra{}contrato.pdf", texto(&base()), std::path::MAIN_SEPARATOR);
        assert!(validar_arquivo_para_abrir(&texto(&base()), &vizinha).is_err());
    }

    #[test]
    fn recusa_caminho_relativo() {
        assert!(validar_arquivo_para_abrir(&texto(&base()), "contrato.pdf").is_err());
    }

    #[test]
    fn recusa_extensao_executavel() {
        for nome in ["instalar.exe", "script.PS1", "atalho.lnk", "rotina.Bat"] {
            let arquivo = base().join(nome);
            assert!(validar_arquivo_para_abrir(&texto(&base()), &texto(&arquivo)).is_err(), "{}", nome);
        }
    }
}

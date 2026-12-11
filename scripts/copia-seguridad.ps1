<#
  Copia de seguridad de la base de datos de Kommandex (PowerShell 7).
  Requisitos: Supabase CLI y el proyecto enlazado (supabase link).
  Uso:  pwsh ./scripts/copia-seguridad.ps1
  Genera en ./copias un archivo .sql con el esquema y otro con los datos.
#>
$ErrorActionPreference = 'Stop'
$carpeta = Join-Path $PSScriptRoot '..' 'copias'
New-Item -ItemType Directory -Force -Path $carpeta | Out-Null
$fecha = Get-Date -Format 'yyyy-MM-dd_HH-mm'

supabase db dump --linked -f (Join-Path $carpeta "esquema_$fecha.sql")
supabase db dump --linked --data-only --use-copy -f (Join-Path $carpeta "datos_$fecha.sql")

Write-Host "Copia guardada en $carpeta"
Write-Host 'Recuerda: las imágenes de Storage no van en el volcado; descárgalas desde el panel de Supabase si las necesitas.'

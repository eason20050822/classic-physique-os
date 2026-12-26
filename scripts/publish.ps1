# One-time creation and publication for the owner. Ongoing deploys only require git push.
[CmdletBinding()]
param([switch] $PreflightOnly)
$ErrorActionPreference = 'Stop'
$Owner = 'eason20050822'
$Repo = "$Owner/classic-physique-os"
$Path = "repos/$Repo"
$remote = "https://github.com/$Repo.git"

function Get-FormaGitHubField([string] $Endpoint, [string] $Query) {
    $answer = & gh api $Endpoint --jq $Query
    if ($LASTEXITCODE -ne 0) { throw "GitHub request failed for $Endpoint." }
    return $answer
}
function Test-FormaResource([string] $Endpoint) {
    # Only an explicit Not Found allows creating a new site. Auth and network failures are fatal.
    $ErrorActionPreference = 'Continue'
    $headers = & gh api $Endpoint --include --silent 2>&1
    if ($LASTEXITCODE -eq 0) { return $true }
    if (($headers -join ' ') -match 'HTTP(?:/\S+)? 404\b') { return $false }
    throw "Unable to check $Endpoint. Verify GitHub permissions and network."
}
Push-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
try {
    if ((Get-FormaGitHubField 'user' '.login') -cne $Owner) { throw "Sign in to gh as $Owner." }
    if ((& git branch --show-current) -cne 'main') { throw 'Check out the main branch.' }
    $fetchUrls = @(& git remote get-url --all origin)
    if ($LASTEXITCODE -ne 0 -or $fetchUrls.Count -ne 1 -or $fetchUrls[0] -cne $remote) {
        throw "Expected one fetch URL for origin, $remote."
    }
    $pushUrls = @(& git remote get-url --push --all origin)
    if ($LASTEXITCODE -ne 0 -or $pushUrls.Count -ne 1 -or $pushUrls[0] -cne $remote) {
        throw "Expected one push URL for origin, $remote."
    }
    if ((& git status --porcelain) -or $LASTEXITCODE -ne 0) { throw 'Commit reviewed changes before publishing.' }
    if (-not (Test-Path -LiteralPath '.github/workflows/deploy-pages.yml')) { throw 'Missing Pages workflow.' }
    $exists = Test-FormaResource $Path
    if ($exists) {
        if ((Get-FormaGitHubField $Path '.visibility') -cne 'public') { throw 'Existing repository is not public.' }
        if ((Get-FormaGitHubField $Path '.default_branch') -cne 'main') { throw 'Unexpected remote default branch.' }
    }
    Write-Output "Owner $Owner verified. Public repository exists: $exists."
    if ($PreflightOnly) { return }
    if (-not $exists) {
        & gh repo create $Repo --public --description 'FORMA | Classic physique training, nutrition and contest preparation. Offline-first Chinese PWA.'
        if ($LASTEXITCODE -ne 0) { throw 'Repository creation failed.' }
    }
    $sha = & git rev-parse HEAD
    $prior = & git -c 'credential.helper=' -c 'credential.helper=!gh auth git-credential' ls-remote origin refs/heads/main
    if ($LASTEXITCODE -ne 0) { throw 'Unable to verify remote main.' }
    & git -c 'credential.helper=' -c 'credential.helper=!gh auth git-credential' push -u origin main
    if ($LASTEXITCODE -ne 0) { throw 'Push failed. No force push was attempted.' }
    if (-not (Test-FormaResource "$Path/pages")) {
        & gh api --method POST "$Path/pages" -f build_type=workflow --silent
        if ($LASTEXITCODE -ne 0) { throw 'Unable to create the Pages site.' }
    } elseif ((Get-FormaGitHubField "$Path/pages" '.build_type') -ne 'workflow') {
        & gh api --method PUT "$Path/pages" -f build_type=workflow --silent
        if ($LASTEXITCODE -ne 0) { throw 'Unable to select GitHub Actions as the Pages source.' }
    }
    if ($prior -and (($prior -split '\s+')[0] -eq $sha)) {
        & gh workflow run deploy-pages.yml --repo $Repo --ref main
        if ($LASTEXITCODE -ne 0) { throw "Could not start the Pages workflow for $sha." }
    }
    Write-Output "Deployment requested for $sha. Follow https://github.com/$Repo/actions"
    Write-Output (Get-FormaGitHubField "$Path/pages" '.html_url')
} finally {
    Pop-Location
}

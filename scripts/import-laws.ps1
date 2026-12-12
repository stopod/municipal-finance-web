# Requires PowerShell 7. Generate the local search corpus from the pinned e-Gov revisions.
[CmdletBinding()]
param(
    [ValidatePattern('^\d{4}-\d{2}-\d{2}$')]
    [string]$AsOf = '2026-12-12',
    [string]$OutputPath = (Join-Path $PSScriptRoot '../content/law-corpus.js')
)

$ErrorActionPreference = 'Stop'

function Get-ArticleUnits($article, [string]$scope) {
    $number = $article.GetAttribute('Num')
    $caption = $article.SelectSingleNode('./ArticleCaption')?.InnerText
    foreach ($paragraph in $article.SelectNodes('./Paragraph')) {
        $paragraphNumber = $paragraph.GetAttribute('Num')
        $sentences = @($paragraph.SelectNodes('./ParagraphSentence/Sentence') | ForEach-Object InnerText)
        if ($sentences -and ($sentences -join '').Trim()) {
            @{ scope = $scope; article = $number; paragraph = $paragraphNumber; caption = $caption; text = ($sentences -join '') }
        }
        foreach ($item in $paragraph.SelectNodes('./Item')) {
            $sentence = $item.SelectSingleNode('./ItemSentence')?.InnerText
            if ($sentence -and $sentence.Trim()) {
                @{ scope = $scope; article = $number; paragraph = $paragraphNumber; item = $item.GetAttribute('Num'); caption = $caption; text = $sentence }
            }
            foreach ($subitem in $item.SelectNodes('.//*[starts-with(local-name(), "Subitem") and @Num]')) {
                if ($subitem.LocalName -notmatch '^Subitem\d+$') { continue }
                $subtext = $subitem.SelectSingleNode('./*[contains(local-name(), "Sentence")]')?.InnerText
                if ($subtext -and $subtext.Trim()) {
                    $parents = @($subitem.SelectNodes('ancestor-or-self::*[starts-with(local-name(), "Subitem") and @Num]') | ForEach-Object { $_.GetAttribute('Num') })
                    @{ scope = $scope; article = $number; paragraph = $paragraphNumber; item = $item.GetAttribute('Num'); subitem = ($parents -join '_'); caption = $caption; text = $subtext }
                }
            }
        }
    }
}

function Get-LawCorpus([string]$lawId) {
    $uri = "https://laws.e-gov.go.jp/api/2/law_data/${lawId}?asof=$AsOf&law_full_text_format=xml"
    $data = Invoke-RestMethod $uri -TimeoutSec 40
    $revision = $data.revision_info.law_revision_id
    $date = $data.revision_info.amendment_enforcement_date
    if (!$revision -or !$date -or $date -gt $AsOf) { throw "Unexpected law revision for $lawId" }

    $source = $data.law_full_text
    if (!$source.StartsWith('<')) {
        $source = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($source))
    }
    [xml]$xml = $source
    $body = $xml.SelectSingleNode('/Law/LawBody')
    $units = @(
        foreach ($article in $body.SelectNodes('./MainProvision//Article')) {
            Get-ArticleUnits $article 'main'
        }
        foreach ($appendix in $body.SelectNodes('./AppdxTable')) {
            $title = $appendix.SelectSingleNode('./AppdxTableTitle')?.InnerText
            $relatedArticle = $appendix.SelectSingleNode('./RelatedArticleNum')?.InnerText
            $index = 0
            $rowCaption = ''
            foreach ($row in $appendix.SelectNodes('.//TableRow')) {
                $index++
                $cells = @($row.SelectNodes('./TableColumn') | ForEach-Object { $_.InnerText.Trim() })
                if ($cells.Count -gt 1 -and $cells[0] -match '^[一二三四五六七八九十]+[\s　]') {
                    $rowCaption = $cells[0]
                }
                if ($cells -and ($cells -join '').Trim()) {
                    @{ table = $title; row = $index; category = $rowCaption; relatedArticle = $relatedArticle; text = ($cells -join '　') }
                }
            }
        }
    )
    if (!$units.Count) { throw "No searchable text in $lawId" }
    $suffix = $revision.Substring($lawId.Length + 1)
    @{ id = $lawId; revision = $revision; effective = $date; title = $body.SelectSingleNode('./LawTitle').InnerText; url = "https://laws.e-gov.go.jp/law/$lawId/$suffix"; units = $units }
}

$laws = @(
    Get-LawCorpus '322AC0000000067'
    Get-LawCorpus '322CO0000000016'
)
$payload = @{ asOf = $AsOf; laws = $laws } | ConvertTo-Json -Depth 8 -Compress
Set-Content -LiteralPath $OutputPath -Value "const lawCorpus = $payload;" -Encoding utf8
$laws | ForEach-Object { "$($_.revision): $($_.units.Count) searchable units" }

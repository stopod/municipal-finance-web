node scripts/verify-browser.cjs --practical で019と同じ入力を020の results.json に記録。node scripts/verify-practical.cjs で差分と境界を検証。

既存評価はリポジトリ直下のPowerShellで実行する。

```powershell
foreach($suite in 'original','discovery','comparison','breadth','coverage','roadmap'){foreach($set in 'development','holdout','followup'){if($set -eq 'followup' -and $suite -notin 'discovery','comparison','roadmap'){continue};
$r=node scripts/evaluate-law-search.cjs --suite $suite --set $set --strict;
 "$suite $set $LASTEXITCODE";
 $r | Select-String '"total"|"passed"'}}
$d='specs/004-law-search-evaluation'
node scripts/evaluate-law-search.cjs --set generated --suite expanded --seed expanded-v1 --count 128 --exclude "$d/generated-before.json" --exclude "$d/generated-fresh.json" --exclude "$d/generated-final.json" --strict
node scripts/verify-browser.cjs
```

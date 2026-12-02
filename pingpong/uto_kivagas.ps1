# Az uj_terv.png-bol elkesziti a sajat utot (uto.png).
Add-Type -AssemblyName System.Drawing
$itt = Split-Path -Parent $MyInvocation.MyCommand.Path
$src = New-Object System.Drawing.Bitmap "$itt\uj_terv.png"

# --- uto: a korvonala menten kivagva (a koordinatak 4x nagyitasban lettek bejelolve) ---
$pontok = @(470,133, 640,133, 695,148, 765,188, 825,248, 866,320, 870,470, 852,540, 805,610, 745,662, 690,688,
            640,698, 560,700, 520,722, 497,770, 472,850, 442,920, 420,955, 398,975, 320,975, 262,950, 243,918,
            245,870, 298,770, 338,700, 362,655, 300,630, 220,578, 188,532, 178,495, 178,412, 212,330, 258,268,
            328,198, 400,153)
$poli = for ($i = 0; $i -lt $pontok.Count; $i += 2) {
    New-Object System.Drawing.PointF (($pontok[$i] / 4 + 640 - 684), ($pontok[$i + 1] / 4 + 560 - 592))
}
$uto = New-Object System.Drawing.Bitmap 174, 213
$g = [System.Drawing.Graphics]::FromImage($uto)
$g.SmoothingMode = 'AntiAlias'
$ecset = New-Object System.Drawing.TextureBrush $src
$ecset.TranslateTransform(-684, -592)
$g.FillPolygon($ecset, [System.Drawing.PointF[]]$poli)
$g.Dispose()
$uto.Save("$itt\uto.png")
$uto.Dispose(); $src.Dispose()

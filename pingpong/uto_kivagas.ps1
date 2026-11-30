# Az uj_terv.png-bol elkesziti a sajat utot (uto.png) es a helyere valo asztalfoltot (folt.png).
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

# --- folt: soronkent a ket szel kozotti szinatmenet, majd vissza a kozepvonal ---
$x0 = 668; $y0 = 590; $w = 208; $h = 234
$folt = New-Object System.Drawing.Bitmap $w, $h
for ($j = 0; $j -lt $h; $j++) {
    $y = $y0 + $j
    $b = $src.GetPixel($x0 - 3, $y); $r = $src.GetPixel($x0 + $w + 2, $y)
    for ($i = 0; $i -lt $w; $i++) {
        $t = $i / ($w - 1)
        $c = [System.Drawing.Color]::FromArgb(
            [int]($b.R + ($r.R - $b.R) * $t), [int]($b.G + ($r.G - $b.G) * $t), [int]($b.B + ($r.B - $b.B) * $t))
        $folt.SetPixel($i, $j, $c)
    }
    if ($y -lt 742) {   # kozepvonal az asztal szeleig
        for ($x = 773; $x -le 785; $x++) { $folt.SetPixel($x - $x0, $j, $src.GetPixel($x, 580)) }
    }
}
$folt.Save("$itt\folt.png")

# --- ellenorzo kep (csak ha kerunk): az uto oldalra tolva ---
if ($args.Count) {
    $p = New-Object System.Drawing.Bitmap $src
    $g = [System.Drawing.Graphics]::FromImage($p)
    $g.DrawImage($folt, $x0, $y0, $w, $h)
    $g.DrawImage($uto, 684 + 300, 592, 174, 213)
    $g.Dispose(); $p.Save($args[0]); $p.Dispose()
}
$uto.Dispose(); $folt.Dispose(); $src.Dispose()

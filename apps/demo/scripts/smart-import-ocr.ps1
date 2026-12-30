# Run with Windows PowerShell 5.1 and the en-US Windows OCR language pack.
param([Parameter(Mandatory)][string]$OutputDirectory)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'smart-import-windows-ocr.ps1')

$output = (New-Item -ItemType Directory -Path $OutputDirectory).FullName
$original = Join-Path $output 'original.png'
$width = 640
$height = 360
$selection = [System.Drawing.Rectangle]::new(38, 100, 530, 92)
$background = [System.Drawing.Color]::FromArgb(248, 243, 227)
$ink = [System.Drawing.Color]::FromArgb(25, 38, 59)
$bitmap = [System.Drawing.Bitmap]::new($width, $height)
$font = [System.Drawing.Font]::new('Arial', 56, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$brush = [System.Drawing.SolidBrush]::new($ink)
$art = [System.Drawing.Graphics]::FromImage($bitmap)
try {
    $art.Clear($background)
    $art.FillRectangle([System.Drawing.Brushes]::DarkSlateBlue, 0, 0, $width, 72)
    $art.FillEllipse([System.Drawing.Brushes]::Coral, 496, 218, 98, 98)
    $art.FillEllipse([System.Drawing.Brushes]::Gold, 460, 254, 74, 74)
    $art.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $art.DrawString('SUMMER SALE', $font, $brush, 44, 108)
} finally {
    $art.Dispose()
    $brush.Dispose()
    $font.Dispose()
}

try {
    $bitmap.Save($original, [System.Drawing.Imaging.ImageFormat]::Png)
    $recognized = Get-PngOcr $original

    $lines = @($recognized.Lines | Where-Object {
        $outside = @($_.Words | Where-Object {
            $r = $_.BoundingRect
            $r.X -lt $selection.Left -or $r.Y -lt $selection.Top -or
            ($r.X + $r.Width) -gt $selection.Right -or ($r.Y + $r.Height) -gt $selection.Bottom
        })
        $_.Words.Count -gt 0 -and $outside.Count -eq 0
    })
    if ($lines.Count -ne 1 -or $lines[0].Text -cne 'SUMMER SALE') {
        throw "OCR did not recover the fixture headline exactly. OCR read: $($recognized.Text)"
    }

    $clean = [System.Drawing.Bitmap]$bitmap.Clone()
    try {
        $paint = [System.Drawing.Graphics]::FromImage($clean)
        $paper = [System.Drawing.SolidBrush]::new($bitmap.GetPixel($selection.Left, $selection.Top))
        try { $paint.FillRectangle($paper, $selection) } finally {
            $paper.Dispose()
            $paint.Dispose()
        }
        $removedPixels = 0
        for ($y = 0; $y -lt $height; $y++) {
            for ($x = 0; $x -lt $width; $x++) {
                if ($bitmap.GetPixel($x, $y).ToArgb() -eq $clean.GetPixel($x, $y).ToArgb()) { continue }
                if (!$selection.Contains($x, $y)) { throw "Cleanup changed artwork at ($x, $y)." }
                $removedPixels++
            }
        }
        if ($removedPixels -eq 0) { throw 'Cleanup did not remove any text pixels.' }
        $clean.Save((Join-Path $output 'background.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $clean.Dispose()
    }

    $result = @{
        width = $width; height = $height; text = $lines[0].Text
        layout = @{ x = 52; y = 112; width = 520; height = 76; fontSize = 56 }
        removedPixels = $removedPixels
        unchangedOutsidePixels = $width * $height - $selection.Width * $selection.Height
    }
    [System.IO.File]::WriteAllText((Join-Path $output 'ocr.json'), ($result | ConvertTo-Json))
    $result | ConvertTo-Json
} finally {
    $bitmap.Dispose()
}

# Windows PowerShell 5.1 with the en-US Windows OCR language pack.
param(
    [Parameter(Mandatory)][string]$InputPng,
    [Parameter(Mandatory)][string]$OutputDirectory,
    [ValidateRange(1, 10000)][int]$LineNumber,
    [ValidateNotNullOrEmpty()][string]$CorrectedText
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'smart-import-windows-ocr.ps1')
. (Join-Path $PSScriptRoot 'smart-import-review-dialog.ps1')

function Get-LineCandidate($Line) {
    $bounds = [System.Drawing.Rectangle]::Empty
    $words = @(foreach ($word in $Line.Words) {
        $r = $word.BoundingRect
        $rect = [System.Drawing.Rectangle]::FromLTRB(
            [int][Math]::Floor($r.X), [int][Math]::Floor($r.Y),
            [int][Math]::Ceiling($r.X + $r.Width), [int][Math]::Ceiling($r.Y + $r.Height))
        $bounds = if ($bounds.IsEmpty) { $rect } else { [System.Drawing.Rectangle]::Union($bounds, $rect) }
        [System.Drawing.Rectangle]::Inflate($rect, 2, 2)
    })
    if ($words.Count -gt 0 -and $bounds.Width -gt 0 -and $bounds.Height -gt 0) {
        [pscustomobject]@{ Text = $Line.Text; Bounds = $bounds; Words = $words }
    }
}

function Get-Cleanup([System.Drawing.Bitmap]$Bitmap, $Selected, $Others) {
    $region = [System.Drawing.Rectangle]::Inflate($Selected.Bounds, 4, 4)
    $imageBounds = [System.Drawing.Rectangle]::new(0, 0, $Bitmap.Width, $Bitmap.Height)
    if (!$imageBounds.Contains($region)) { throw 'Cannot verify a solid border this close to the image edge.' }
    foreach ($other in $Others) {
        if ($region.IntersectsWith($other.Bounds)) { throw 'The selected line overlaps another OCR line.' }
    }

    $paper = $Bitmap.GetPixel($region.X, $region.Y)
    if ($paper.A -ne 255) { throw 'Only opaque, solid text backgrounds are supported.' }
    $invalid = 'The text is not isolated on a verified solid background. Nothing was exported.'
    $ink = $null
    $distance = 0
    $pixels = @{}
    $wordBounds = $Selected.Words
    for ($y = $region.Top; $y -lt $region.Bottom; $y++) {
        for ($x = $region.Left; $x -lt $region.Right; $x++) {
            $pixel = $Bitmap.GetPixel($x, $y)
            if ($pixel.ToArgb() -eq $paper.ToArgb()) { continue }
            $insideWord = $false
            foreach ($word in $wordBounds) {
                if ($word.Contains($x, $y)) { $insideWord = $true; break }
            }
            if (!$insideWord -or $pixel.A -ne 255) { throw $invalid }
            $delta = [Math]::Abs($pixel.R - $paper.R) + [Math]::Abs($pixel.G - $paper.G) + [Math]::Abs($pixel.B - $paper.B)
            if ($delta -gt $distance) { $distance = $delta; $ink = $pixel }
            $pixels[$pixel.ToArgb()] = $pixel
        }
    }
    if ($null -eq $ink) { throw 'No foreground pixels were detected.' }

    $dr = $ink.R - $paper.R
    $dg = $ink.G - $paper.G
    $db = $ink.B - $paper.B
    $lengthSquared = $dr * $dr + $dg * $dg + $db * $db
    # Plain antialiased glyphs should contain only blends of one ink and the paper color.
    foreach ($pixel in $pixels.Values) {
        $r = $pixel.R - $paper.R
        $g = $pixel.G - $paper.G
        $b = $pixel.B - $paper.B
        $blend = ($r * $dr + $g * $dg + $b * $db) / $lengthSquared
        if ([Math]::Abs($r - $blend * $dr) -gt 3 -or
            [Math]::Abs($g - $blend * $dg) -gt 3 -or
            [Math]::Abs($b - $blend * $db) -gt 3) { throw $invalid }
    }
    @{ Region = $region; Paper = $paper; Ink = $ink }
}

if ($PSBoundParameters.ContainsKey('CorrectedText') -and
    (!$LineNumber -or [string]::IsNullOrWhiteSpace($CorrectedText) -or $CorrectedText -match '[\r\n]')) {
    throw 'A nonempty, single-line correction requires -LineNumber.'
}

$inputFile = Get-Item -LiteralPath $InputPng
if ($inputFile.PSIsContainer -or $inputFile.Extension -ne '.png') { throw 'Select a PNG file.' }
$bitmap = [System.Drawing.Bitmap]::new($inputFile.FullName)
try {
    if ($bitmap.RawFormat.Guid -ne [System.Drawing.Imaging.ImageFormat]::Png.Guid) { throw 'The input is not a PNG.' }
    if ($bitmap.PixelFormat -band [System.Drawing.Imaging.PixelFormat]::Indexed) {
        throw 'Export the image as an RGB or RGBA PNG, not a palette-indexed PNG.'
    }
    $ocr = Get-PngOcr $inputFile.FullName
    $candidates = @(foreach ($line in $ocr.Lines) { Get-LineCandidate $line })
    if ($candidates.Count -eq 0) { throw 'No English text lines were detected.' }
    if ($LineNumber) {
        if ($LineNumber -gt $candidates.Count) { throw "OCR found only $($candidates.Count) line(s)." }
        $selected = $candidates[$LineNumber - 1]
        $text = if ($CorrectedText) { $CorrectedText.Trim() } else { $selected.Text }
    } else {
        $review = Select-OcrLine $bitmap $candidates
        if ($null -eq $review) { Write-Output 'Review cancelled. Nothing was exported.'; return }
        $selected = $review.Candidate
        $text = $review.Text
    }

    $cleanup = Get-Cleanup $bitmap $selected @($candidates | Where-Object { $_ -ne $selected })
    $output = (New-Item -ItemType Directory -Path $OutputDirectory).FullName
    $clean = [System.Drawing.Bitmap]$bitmap.Clone()
    try {
        $paint = [System.Drawing.Graphics]::FromImage($clean)
        $brush = [System.Drawing.SolidBrush]::new($cleanup.Paper)
        try { $paint.FillRectangle($brush, $cleanup.Region) } finally {
            $brush.Dispose()
            $paint.Dispose()
        }
        $clean.Save((Join-Path $output 'background.png'), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $clean.Dispose()
    }

    $b = $selected.Bounds
    $fontSize = [int][Math]::Ceiling($b.Height / 0.74)
    $ink = $cleanup.Ink
    $report = @{
        width = $bitmap.Width; height = $bitmap.Height; text = $text; recognizedText = $selected.Text
        detectedLines = @($candidates | ForEach-Object { $_.Text })
        layout = @{
            x = $b.X; y = [Math]::Max(0, $b.Y - [int]($fontSize * 0.12)); width = $b.Width
            height = [int][Math]::Ceiling($fontSize * 1.2); fontSize = $fontSize
        }
        style = @{ fontFamily = 'Arial'; fontWeight = 'normal'; fill = '#{0:x2}{1:x2}{2:x2}' -f $ink.R, $ink.G, $ink.B }
        cleanupRegion = @{ x = $cleanup.Region.X; y = $cleanup.Region.Y; width = $cleanup.Region.Width; height = $cleanup.Region.Height }
        fidelity = 'Approximate position and typography. Other artwork remains flattened.'
    }
    [System.IO.File]::WriteAllText((Join-Path $output 'ocr.json'), ($report | ConvertTo-Json))
    $report | ConvertTo-Json
} finally {
    $bitmap.Dispose()
}

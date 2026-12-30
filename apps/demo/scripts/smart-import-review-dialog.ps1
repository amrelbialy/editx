function Select-OcrLine($Bitmap, $Candidates) {
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.Application]::EnableVisualStyles()
    $form = [System.Windows.Forms.Form]::new()
    $form.Text = 'Editx Smart Import - Select one text line'
    $form.AutoScaleMode = 'None'
    $form.FormBorderStyle = 'FixedDialog'
    $form.MaximizeBox = $false
    $form.StartPosition = 'CenterScreen'
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
    $scale = [Math]::Min(($screen.Width - 80) / $Bitmap.Width, ($screen.Height - 180) / $Bitmap.Height)
    $scale = [Math]::Min(1, $scale)
    $width = [int][Math]::Floor($Bitmap.Width * $scale)
    $height = [int][Math]::Floor($Bitmap.Height * $scale)
    $form.ClientSize = [System.Drawing.Size]::new([Math]::Max(430, $width + 24), $height + 106)

    $preview = [System.Windows.Forms.PictureBox]::new()
    $preview.SetBounds(12, 12, $width, $height)
    $preview.SizeMode = 'StretchImage'
    $preview.Image = $Bitmap
    $preview.Cursor = [System.Windows.Forms.Cursors]::Hand
    $label = [System.Windows.Forms.Label]::new()
    $label.SetBounds(12, $height + 24, $form.ClientSize.Width - 24, 20)
    $label.Text = 'Click an outlined line to review and correct the recognized text.'
    $textBox = [System.Windows.Forms.TextBox]::new()
    $textBox.SetBounds(12, $height + 50, $form.ClientSize.Width - 148, 26)
    $textBox.Enabled = $false
    $save = [System.Windows.Forms.Button]::new()
    $save.SetBounds($form.ClientSize.Width - 126, $height + 48, 114, 28)
    $save.Text = 'Use this text'
    $save.Enabled = $false
    $save.DialogResult = 'OK'
    $form.AcceptButton = $save
    $form.Controls.AddRange(@($preview, $label, $textBox, $save))

    $state = @{ Selected = $null }
    $scaleX = $width / $Bitmap.Width
    $scaleY = $height / $Bitmap.Height
    $preview.add_Paint({
        param($sender, $eventArgs)
        foreach ($candidate in $Candidates) {
            $b = $candidate.Bounds
            $pen = if ($state.Selected -eq $candidate) { [System.Drawing.Pens]::DarkOrange } else { [System.Drawing.Pens]::DeepSkyBlue }
            $eventArgs.Graphics.DrawRectangle($pen, [single]($b.X * $scaleX), [single]($b.Y * $scaleY), [single]($b.Width * $scaleX), [single]($b.Height * $scaleY))
        }
    })
    $preview.add_MouseClick({
        param($sender, $eventArgs)
        $x = [int][Math]::Floor($eventArgs.X / $scaleX)
        $y = [int][Math]::Floor($eventArgs.Y / $scaleY)
        foreach ($candidate in $Candidates) {
            if (!$candidate.Bounds.Contains($x, $y)) { continue }
            $state.Selected = $candidate
            $textBox.Enabled = $true
            $textBox.Text = $candidate.Text
            $textBox.Focus() | Out-Null
            $textBox.SelectAll()
            $preview.Invalidate()
            break
        }
    })
    $textBox.add_TextChanged({ $save.Enabled = ![string]::IsNullOrWhiteSpace($textBox.Text) })

    try {
        if ($form.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
            @{ Candidate = $state.Selected; Text = $textBox.Text.Trim() }
        }
    } finally {
        $form.Dispose()
    }
}

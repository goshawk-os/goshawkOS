# ==============================================================================
# Aegis Browser — Windows In-Browser UI Locale Rebrander (DataPack v4 / v5)
# Replaces user-visible "Chromium" UI strings inside engine locales\*.pak with
# "Aegis" (window titles, menus, tooltips, prompts, dialogs, and engine pages)
# while preserving URLs, binary layout, aliases, and exact offsets.
# ==============================================================================
param(
    [Parameter(Mandatory = $true)]
    [string]$LocalesDir,
    [switch]$Quiet
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $LocalesDir)) {
    exit 0
}

$RebrandCSharp = @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;

public static class AegisPakRebrander
{
    private static readonly Regex UrlRegex = new Regex(
        @"(?:https?|chrome|chromium|about|devtools|file)://[^\s""'<>()]+|[A-Za-z0-9._-]*chromium\.org(?:/[^\s""'<>()]*)?",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly KeyValuePair<Regex, string>[] PhraseReplacements = new[]
    {
        new KeyValuePair<Regex, string>(new Regex(@"\bThe\s+Chromium\s+Authors\b", RegexOptions.Compiled), "Aegis Browser Team"),
        new KeyValuePair<Regex, string>(new Regex(@"\bThe\s+Chromium\s+Project\b", RegexOptions.Compiled), "The Aegis Browser Project"),
        new KeyValuePair<Regex, string>(new Regex(@"\bChromium\s+Web\s+Store\b", RegexOptions.Compiled), "Aegis Extension Store"),
        new KeyValuePair<Regex, string>(new Regex(@"\bChromium\s+Password\s+Manager\b", RegexOptions.Compiled), "Aegis Password Manager"),
    };

    private static readonly Regex WordUpperRegex = new Regex(
        @"(?<![A-Za-z0-9_/-])(?<![A-Za-z0-9]\.)&?C&?H&?R&?O&?M&?I&?U&?M(?![A-Za-z0-9_-])(?!\.[A-Za-z0-9])",
        RegexOptions.Compiled);

    private static readonly Regex WordTitleRegex = new Regex(
        @"(?<![A-Za-z0-9_/-])(?<![A-Za-z0-9]\.)&?C&?h&?r&?o&?m&?i&?u&?m(?![A-Za-z0-9_-])(?!\.[A-Za-z0-9])",
        RegexOptions.Compiled);

    private static string RebrandText(string text)
    {
        if (string.IsNullOrEmpty(text)) return text;
        if (text.Replace("&", "").IndexOf("chromium", StringComparison.OrdinalIgnoreCase) < 0) return text;

        var masked = new List<string>();
        string s = UrlRegex.Replace(text, m =>
        {
            int idx = masked.Count;
            masked.Add(m.Value);
            return "\u0000AEGISURL" + idx + "\u0000";
        });

        foreach (var pair in PhraseReplacements)
        {
            s = pair.Key.Replace(s, pair.Value);
        }

        s = WordUpperRegex.Replace(s, m => m.Value.Contains("&") ? "&AEGIS" : "AEGIS");
        s = WordTitleRegex.Replace(s, m => m.Value.Contains("&") ? "&Aegis" : "Aegis");

        for (int i = 0; i < masked.Count; i++)
        {
            s = s.Replace("\u0000AEGISURL" + i + "\u0000", masked[i]);
        }

        return s;
    }

    public static int PatchPakFile(string pakPath)
    {
        byte[] data = File.ReadAllBytes(pakPath);
        if (data.Length < 12) return 0;

        uint version = BitConverter.ToUInt32(data, 0);
        byte encoding;
        int resourceCount;
        int aliasCount;
        int tableOffset;

        if (version == 4)
        {
            resourceCount = (int)BitConverter.ToUInt32(data, 4);
            encoding = data[8];
            aliasCount = 0;
            tableOffset = 9;
        }
        else if (version == 5)
        {
            encoding = data[4];
            resourceCount = BitConverter.ToUInt16(data, 8);
            aliasCount = BitConverter.ToUInt16(data, 10);
            tableOffset = 12;
        }
        else
        {
            return 0;
        }

        Encoding textEnc;
        if (encoding == 1) textEnc = new UTF8Encoding(false, true);
        else if (encoding == 2) textEnc = new UnicodeEncoding(false, false, true);
        else return 0; // Binary pack

        int entriesEnd = tableOffset + (resourceCount + 1) * 6;
        int aliasesEnd = entriesEnd + aliasCount * 4;
        if (aliasesEnd > data.Length) return 0;

        ushort[] ids = new ushort[resourceCount + 1];
        uint[] offsets = new uint[resourceCount + 1];
        int pos = tableOffset;
        for (int i = 0; i <= resourceCount; i++)
        {
            ids[i] = BitConverter.ToUInt16(data, pos);
            offsets[i] = BitConverter.ToUInt32(data, pos + 2);
            pos += 6;
        }

        byte[] aliasBytes = new byte[aliasCount * 4];
        if (aliasCount > 0)
        {
            Buffer.BlockCopy(data, pos, aliasBytes, 0, aliasBytes.Length);
        }

        byte[][] payloads = new byte[resourceCount][];
        int changed = 0;
        for (int i = 0; i < resourceCount; i++)
        {
            uint start = offsets[i];
            uint end = offsets[i + 1];
            if (start < (uint)aliasesEnd || end < start || end > (uint)data.Length)
            {
                return 0;
            }
            int len = (int)(end - start);
            byte[] slice = new byte[len];
            if (len > 0) Buffer.BlockCopy(data, (int)start, slice, 0, len);

            try
            {
                string decoded = textEnc.GetString(slice);
                string updated = RebrandText(decoded);
                if (!string.Equals(updated, decoded, StringComparison.Ordinal))
                {
                    payloads[i] = textEnc.GetBytes(updated);
                    changed++;
                }
                else
                {
                    payloads[i] = slice;
                }
            }
            catch
            {
                payloads[i] = slice;
            }
        }

        if (changed == 0) return 0;

        using (var ms = new MemoryStream(data.Length))
        using (var bw = new BinaryWriter(ms))
        {
            if (version == 4)
            {
                bw.Write((uint)4);
                bw.Write((uint)resourceCount);
                bw.Write(encoding);
            }
            else
            {
                bw.Write((uint)5);
                bw.Write(encoding);
                bw.Write((byte)0);
                bw.Write((byte)0);
                bw.Write((byte)0);
                bw.Write((ushort)resourceCount);
                bw.Write((ushort)aliasCount);
            }

            uint cursor = (uint)aliasesEnd;
            for (int i = 0; i < resourceCount; i++)
            {
                bw.Write(ids[i]);
                bw.Write(cursor);
                cursor += (uint)payloads[i].Length;
            }
            bw.Write((ushort)0);
            bw.Write(cursor);

            if (aliasBytes.Length > 0) bw.Write(aliasBytes);
            for (int i = 0; i < resourceCount; i++)
            {
                if (payloads[i].Length > 0) bw.Write(payloads[i]);
            }

            string tmpPath = pakPath + ".aegis-tmp";
            File.WriteAllBytes(tmpPath, ms.ToArray());
            File.Copy(tmpPath, pakPath, true);
            File.Delete(tmpPath);
        }

        return changed;
    }
}
'@

if (-not ([System.Management.Automation.PSTypeName]'AegisPakRebrander').Type) {
    Add-Type -TypeDefinition $RebrandCSharp -Language CSharp | Out-Null
}

$patchedFiles = 0
$totalStrings = 0

Get-ChildItem -LiteralPath $LocalesDir -Filter '*.pak' -File -ErrorAction SilentlyContinue | ForEach-Object {
    try {
        $n = [AegisPakRebrander]::PatchPakFile($_.FullName)
        if ($n -gt 0) {
            $patchedFiles++
            $totalStrings += $n
        }
    } catch {
        # Skip locked or unreadable files gracefully
    }
}

if (-not $Quiet -and $patchedFiles -gt 0) {
    Write-Host "    [OK] Rebranded $patchedFiles locale pack(s) to Aegis ($totalStrings UI strings updated)" -ForegroundColor Green
}

import { spawn } from "node:child_process";
import fs from "node:fs";
import { validateSafeLocalDirectoryInput } from "../security/auth.js";

const PICKER_SCRIPT = [
  "Add-Type -AssemblyName System.Windows.Forms",
  "$owner = New-Object System.Windows.Forms.Form",
  "$owner.TopMost = $true",
  "$dlg = New-Object System.Windows.Forms.FolderBrowserDialog",
  "$dlg.Description = 'Select QNX Project Directory'",
  "$dlg.UseDescriptionForTitle = $true",
  "$dlg.ShowNewFolderButton = $true",
  "if ($env:QNXFORGE_INITIAL_DIR -and (Test-Path $env:QNXFORGE_INITIAL_DIR)) { $dlg.SelectedPath = $env:QNXFORGE_INITIAL_DIR }",
  "if ($dlg.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dlg.SelectedPath) }",
  "$owner.Dispose()",
].join("; ");

export function pickWindowsDirectory(initialPath?: string): Promise<{
  cancelled: boolean;
  path: string | null;
}> {
  return new Promise((resolve, reject) => {
    let safeInitial = "";
    if (initialPath && initialPath.trim()) {
      const check = validateSafeLocalDirectoryInput(initialPath);
      if (check.ok && fs.existsSync(check.normalized)) {
        safeInitial = check.normalized;
      }
    }

    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-STA", "-Command", PICKER_SCRIPT],
      {
        shell: false,
        windowsHide: true,
        env: {
          ...process.env,
          ...(safeInitial ? { QNXFORGE_INITIAL_DIR: safeInitial } : {}),
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    let stdout = "";
    let stderr = "";
    let done = false;

    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        child.kill();
        reject(new Error("Folder picker timed out after 120 seconds."));
      }
    }, 120_000);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf-8");
    });

    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf-8");
    });

    child.on("error", (err) => {
      if (!done) {
        done = true;
        clearTimeout(timer);
        reject(err);
      }
    });

    child.on("close", (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      const selected = stdout.trim();
      if (code !== 0 && !selected) {
        reject(
          new Error(
            stderr.trim() || `Folder picker exited with code ${code ?? "null"}.`
          )
        );
        return;
      }
      if (!selected) {
        resolve({ cancelled: true, path: null });
        return;
      }
      resolve({ cancelled: false, path: selected });
    });
  });
}

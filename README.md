# QNXForge

**Build. Analyze. Debug. Simplify QNX Development.**

QNXForge is an open-source, web-based developer workspace for **QNX SDP 8.0** on **Windows 11**. It connects a modern Next.js engineering dashboard to your locally installed QNX toolchain (`qcc`, `q++`, `make`, `readelf`, `size`, `mkifs`) through an authenticated local Windows agent—executing real QNX builds, inspecting compiled QNX Neutrino ELF binaries, streaming compiler output, parsing structured diagnostics, validating project configurations, and storing build history in SQLite.

**Hackathon Category:** Developer Tooling & Host Tools (QNX Global Hackathon)  
**License:** MIT ([LICENSE](./LICENSE))

---

## Architecture

```text
Browser UI (Next.js App Router, React, Tailwind CSS, Monaco Editor, Recharts)
  │
  ▼  Validated JSON APIs (Zod + Prisma + SQLite)
Next.js Route Handlers (src/app/api/*)
  │
  ▼  Authorization: Bearer <QNX_AGENT_TOKEN> (Loopback 127.0.0.1:4780)
QNXForge Local Agent (agent/ — Node.js + TypeScript)
  │
  ▼  child_process.spawn (argument arrays only, shell: false)
QNX SDP 8.0 Toolchain (qcc.exe, q++.exe, make.exe, ntox86_64-readelf, ntoaarch64-readelf)
```

### Evidence of Real QNX SDP 8.0 Integration
- `agent/src/qnx/detect.ts` (`verifyQnxEnvironment`, `discoverQnxInstallations`): Detects `C:\QNX\qnx800_2` / `C:\QNX\qnx800`, derives `QNX_HOST` / `QNX_TARGET` / `MAKEFLAGS`, and executes `qcc.exe -V` and `make.exe --version` to verify installed targets (`12.2.0,gcc_ntox86_64*`, `12.2.0,gcc_ntoaarch64le*`).
- `agent/src/process/build-manager.ts` (`startQnxBuild`, `cancelAgentBuild`): Executes real `make.exe` and `qcc.exe` / `q++.exe` builds against allowlisted project directories, captures timestamped `stdout`/`stderr`, enforces timeouts, and supports Windows process-tree cancellation.
- `agent/src/qnx/inspect-binary.ts` (`inspectBuiltQnxArtifacts`): Inspects compiled QNX ELF64 binaries using `ntox86_64-readelf.exe` / `ntoaarch64-readelf.exe` and `size.exe`, and checks `mkifs.exe` / `mkqnximage.bat` / QEMU availability.
- `src/services/diagnostic-service.ts` & `src/services/configuration-service.ts`: Parses real `qcc` / `ld` / `make` diagnostics and validates QNX project configurations without auto-modifying user files.
- `samples/hello-qnx/` & `samples/qnx-realtime-info/`: Bundled QNX SDP 8.0 sample projects (including `<sys/neutrino.h>`, `<sys/syspage.h>`, `ClockCycles()`, `SYSPAGE_ENTRY(qtime)`).

---

## Target QNX Version, Architecture & Toolchain

| Component | Details |
| :--- | :--- |
| **QNX Version** | **QNX Software Development Platform (SDP) 8.0** (tested with `C:\QNX\qnx800_2` via QNX Everywhere) |
| **Targets** | `12.2.0,gcc_ntox86_64` (**x86_64 QEMU** & x86_64 targets) and `12.2.0,gcc_ntoaarch64le` (**ARM64 / Raspberry Pi 4** hardware targets) |
| **Toolchain Used** | `qcc.exe`, `q++.exe` (GCC 12.2.0 QNX compiler driver), GNU `make.exe`, `ntox86_64-readelf.exe`, `ntoaarch64-readelf.exe`, `size.exe`, `mkifs.exe`, `mkqnximage.bat` |
| **Host OS** | Windows 11 + Node.js `20.9+` |

---

## Key Features

- **QNX Environment Verifier (`/environment`):** Auto-detects QNX SDP 8.0 folders, verifies `QNX_HOST` / `QNX_TARGET` / `MAKEFLAGS`, and enumerates `qcc -V` compilation targets.
- **Projects Workspace & Native Folder Picker (`/projects`):** Create new QNX C/C++ Makefile projects, import existing QNX directories with native Windows folder selection and metadata inspection, and inspect source files in **Monaco Editor**.
- **Build Center & Live Terminal (`/build-center`, `/terminal`):** Run `make`, `qcc`, or `q++` builds, cancel active Windows process trees, stream timestamped stdout/stderr logs, and run **Inspect Compiled ELF** for ELF64 header, section sizes (`.text`, `.data`, `.bss`), shared libraries (`libc.so.6`), and `mkifs` / QEMU availability.
- **Diagnostics Analyzer (`/diagnostics`):** Parses `qcc` / `ld` / `make` diagnostics, groups repeated header errors with expandable per-line locations, jumps to the failing line in Monaco, and displays rule-based QNX troubleshooting plus optional AI suggestions.
- **Configuration Validator, History & Reports (`/configuration`, `/history`, `/reports`):** Read-only Makefile & target alignment validation, searchable SQLite build history, and Markdown / JSON / `.log` exports.

---

## Prerequisites

1. **Windows 11**
2. **Node.js `20.9+`** (includes `npm`)
3. **QNX SDP 8.0** installed locally (e.g. `C:\QNX\qnx800_2` or `C:\QNX\qnx800` via QNX Everywhere)

---

## Quick Start (Build & Run Instructions)

```powershell
git clone https://github.com/aankit-roy/qnxforge.git
cd qnxforge
npm install
npm run setup
```

`npm run setup` ([scripts/setup.mjs](./scripts/setup.mjs)) generates matching `.env` and `agent/.env` files with a local `QNX_AGENT_TOKEN`, initializes the SQLite database (`npx prisma generate` + `npx prisma migrate deploy`), and compiles the local QNX agent (`npm run agent:build`).

### Start Both Services (Two Terminals)
In **Terminal 1** (Local QNX Windows Agent):
```powershell
npm run agent:dev
```
In **Terminal 2** (QNXForge Web Workspace):
```powershell
npm run dev
```

Open **`http://localhost:3000`**.

---

## Testing With Bundled QNX Samples

1. Open **QNX Environment** (`/environment`) to verify `Connected to QNX SDP 8.0`, `QNX_HOST`, `QNX_TARGET`, and `qcc -V` targets.
2. Open **Projects** (`/projects`) → **Import Existing** and register either bundled sample folder:
   - `<repo-path>\samples\hello-qnx` (`<sys/utsname.h>`)
   - `<repo-path>\samples\qnx-realtime-info` (`<sys/neutrino.h>`, `<sys/syspage.h>`, `ClockCycles()`)
   *(Or use **Create Project** to scaffold a new standalone QNX project anywhere on disk.)*
3. Open **Build Center** (`/build-center`), pick `12.2.0,gcc_ntox86_64` or `12.2.0,gcc_ntoaarch64le`, and click **Start Build**.
4. After a successful build, click **Inspect Compiled ELF** to verify the ELF64 header, architecture, section sizes, and QNX shared libraries (`libc.so.6`).
5. Introduce a compile error in a sample file, rebuild, and open **Diagnostics** (`/diagnostics`) to jump directly to the error line in Monaco Editor and inspect rule-based + optional AI troubleshooting.

---

## Scripts

| Script | Purpose |
| :--- | :--- |
| `npm run setup` | One-step env token generation, SQLite migration, and agent build |
| `npm run dev` | Start Next.js web application in development mode |
| `npm run build` | Build Next.js production bundle |
| `npm run start` | Start Next.js production server |
| `npm run lint` | Run ESLint checks |
| `npm test` | Run repository & security verification tests (`node --test`) |
| `npm run agent:dev` | Compile and run local Windows QNX agent |
| `npm run agent:build` | Compile local agent TypeScript to `agent/dist` |
| `npm run agent:start` | Run compiled local agent |

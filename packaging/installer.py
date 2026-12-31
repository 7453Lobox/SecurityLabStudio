"""
============================================================================
 INSTALADOR de Security Lab Studio (Windows, por usuario, sin admin)
============================================================================
 Un Setup.exe propio en Python:
   - Lleva la app portable dentro (bundle PyInstaller).
   - La copia a %LOCALAPPDATA%\\Programs\\SecurityLabStudio.
   - Crea accesos directos (Escritorio + Menu Inicio).
   - Registra el desinstalador en "Agregar o quitar programas" (HKCU).
   - Con --uninstall, desinstala.
 No necesita instalar nada mas. Herramienta educativa / entorno controlado.
============================================================================
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import winreg

APP_NAME = "Security Lab Studio"
APP_KEY = "SecurityLabStudio"
EXE_NAME = "SecurityLabStudio.exe"
VERSION = "0.4.0"
PUBLISHER = "CompuPhone"

INSTALL_DIR = os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")),
                           "Programs", APP_KEY)
UNINSTALL_REG = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\\" + APP_KEY


def _res(name: str) -> str:
    """Ruta a un recurso incrustado (PyInstaller) o junto al script."""
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, name)


def _startup_folder() -> str:
    return os.path.join(os.environ["APPDATA"], "Microsoft", "Windows",
                        "Start Menu", "Programs")


def _desktop() -> str:
    return os.path.join(os.path.expanduser("~"), "Desktop")


def _make_shortcut(lnk: str, target: str, icon: str, workdir: str) -> None:
    ps = (
        "$s=(New-Object -COM WScript.Shell).CreateShortcut('{lnk}');"
        "$s.TargetPath='{t}';$s.WorkingDirectory='{w}';"
        "$s.IconLocation='{i}';$s.Description='{d}';$s.Save()"
    ).format(lnk=lnk, t=target, w=workdir, i=icon, d=APP_NAME)
    subprocess.run(["powershell", "-NoProfile", "-Command", ps],
                   creationflags=0x08000000)  # CREATE_NO_WINDOW


# --------------------------------------------------------------------------
def do_install(log=print) -> None:
    os.makedirs(INSTALL_DIR, exist_ok=True)

    log("Copiando la aplicación (incluye hashcat, puede tardar)…")
    payload = _res("payload")  # carpeta onedir completa (exe + _internal con hashcat)
    shutil.copytree(payload, INSTALL_DIR, dirs_exist_ok=True)

    icon_dst = os.path.join(INSTALL_DIR, "logo.ico")
    try:
        shutil.copy2(_res("logo.ico"), icon_dst)
    except OSError:
        icon_dst = os.path.join(INSTALL_DIR, EXE_NAME)

    # El propio Setup se copia como desinstalador.
    unins = os.path.join(INSTALL_DIR, "Uninstall.exe")
    try:
        shutil.copy2(sys.executable, unins)
    except OSError:
        unins = os.path.join(INSTALL_DIR, EXE_NAME)

    log("Creando accesos directos…")
    target = os.path.join(INSTALL_DIR, EXE_NAME)
    for folder in (_desktop(), _startup_folder()):
        try:
            _make_shortcut(os.path.join(folder, APP_NAME + ".lnk"),
                           target, icon_dst, INSTALL_DIR)
        except Exception as exc:  # noqa: BLE001
            log(f"  (aviso: no se pudo crear acceso en {folder}: {exc})")

    log("Registrando el desinstalador…")
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, UNINSTALL_REG) as k:
        winreg.SetValueEx(k, "DisplayName", 0, winreg.REG_SZ, APP_NAME)
        winreg.SetValueEx(k, "DisplayVersion", 0, winreg.REG_SZ, VERSION)
        winreg.SetValueEx(k, "Publisher", 0, winreg.REG_SZ, PUBLISHER)
        winreg.SetValueEx(k, "InstallLocation", 0, winreg.REG_SZ, INSTALL_DIR)
        winreg.SetValueEx(k, "DisplayIcon", 0, winreg.REG_SZ, icon_dst)
        winreg.SetValueEx(k, "UninstallString", 0, winreg.REG_SZ, f'"{unins}" --uninstall')
        winreg.SetValueEx(k, "NoModify", 0, winreg.REG_DWORD, 1)
        winreg.SetValueEx(k, "NoRepair", 0, winreg.REG_DWORD, 1)

    log("¡Instalación completada!")


def do_uninstall(log=print) -> None:
    log("Eliminando accesos directos…")
    for folder in (_desktop(), _startup_folder()):
        lnk = os.path.join(folder, APP_NAME + ".lnk")
        try:
            if os.path.exists(lnk):
                os.remove(lnk)
        except OSError:
            pass

    log("Quitando el registro…")
    try:
        winreg.DeleteKey(winreg.HKEY_CURRENT_USER, UNINSTALL_REG)
    except OSError:
        pass

    log("Borrando los archivos…")
    # Uninstall.exe se está ejecutando desde INSTALL_DIR: borramos la carpeta
    # tras salir, con un cmd diferido.
    subprocess.Popen(
        f'cmd /c timeout /t 2 >nul & rmdir /s /q "{INSTALL_DIR}"',
        shell=True, creationflags=0x08000000)
    log("Desinstalación completada.")


# --------------------------------------------------------------------------
def gui(uninstall: bool) -> None:
    import tkinter as tk
    from tkinter import ttk

    root = tk.Tk()
    root.title(("Desinstalar " if uninstall else "Instalar ") + APP_NAME)
    root.geometry("460x300")
    root.resizable(False, False)

    try:
        root.iconbitmap(_res("logo.ico"))
    except Exception:  # noqa: BLE001
        pass

    tk.Label(root, text=APP_NAME, font=("Segoe UI", 16, "bold")).pack(pady=(18, 2))
    tk.Label(root, text=f"Versión {VERSION} · {PUBLISHER}",
             fg="#5a626e").pack()
    tk.Label(root, text=("Se desinstalará de:" if uninstall else "Se instalará en:"),
             fg="#5a626e").pack(pady=(14, 0))
    tk.Label(root, text=INSTALL_DIR, font=("Consolas", 9)).pack()

    status = tk.Label(root, text="", fg="#007a14", wraplength=420, justify="center")
    status.pack(pady=10)

    btn = ttk.Button(root)
    btn.pack(pady=4)

    def log(msg: str) -> None:
        status.config(text=msg)
        root.update()

    def run() -> None:
        btn.config(state="disabled")
        try:
            if uninstall:
                do_uninstall(log)
            else:
                do_install(log)
            done = ttk.Button(root, text="Cerrar", command=root.destroy)
            done.pack()
            if not uninstall:
                ttk.Button(
                    root, text="Abrir la app",
                    command=lambda: (os.startfile(os.path.join(INSTALL_DIR, EXE_NAME)), root.destroy()),
                ).pack(pady=4)
        except Exception as exc:  # noqa: BLE001
            log(f"Error: {exc}")
            btn.config(state="normal")

    btn.config(text=("Desinstalar" if uninstall else "Instalar"), command=run)
    root.mainloop()


def main() -> None:
    uninstall = "--uninstall" in sys.argv
    if "--silent" in sys.argv:
        (do_uninstall if uninstall else do_install)()
    else:
        gui(uninstall)


if __name__ == "__main__":
    main()

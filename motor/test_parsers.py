"""Tests de los parsers puros del LinuxDriver (se ejecutan en cualquier SO)."""
import os
import tempfile

from drivers import _parse_airodump_csv, _parse_hashcat_status, _read_cracked

SAMPLE_CSV = """\
BSSID, First time seen, Last time seen, channel, Speed, Privacy, Cipher, Authentication, Power, # beacons, # IV, LAN IP, ID-length, ESSID, Key
AA:BB:CC:11:22:33, 2024-01-01 10:00:00, 2024-01-01 10:05:00, 6, 130, WPA2, CCMP, PSK, -42, 100, 5, 0.0.0.0, 9, LAB_Router,
DE:AD:BE:EF:00:01, 2024-01-01 10:00:00, 2024-01-01 10:05:00, 36, 866, WPA3, CCMP, SAE, -61, 80, 0, 0.0.0.0, 9, Pruebas-5G,
C0:FF:EE:12:34:56, 2024-01-01 10:00:00, 2024-01-01 10:05:00, 1, 54, WPA2, CCMP, PSK, -70, 60, 2, 0.0.0.0, 8, IoT_Viejo,

Station MAC, First time seen, Last time seen, Power, # packets, BSSID, Probed ESSIDs
11:11:11:11:11:11, 2024-01-01 10:01:00, 2024-01-01 10:05:00, -50, 200, AA:BB:CC:11:22:33,
22:22:22:22:22:22, 2024-01-01 10:01:00, 2024-01-01 10:05:00, -55, 150, AA:BB:CC:11:22:33,
33:33:33:33:33:33, 2024-01-01 10:01:00, 2024-01-01 10:05:00, -60, 100, C0:FF:EE:12:34:56,
"""


def test_airodump_csv():
    fd, path = tempfile.mkstemp(suffix=".csv")
    os.write(fd, SAMPLE_CSV.encode())
    os.close(fd)
    try:
        nets = _parse_airodump_csv(path)
    finally:
        os.remove(path)

    assert len(nets) == 3, f"esperaba 3 redes, hay {len(nets)}"
    by_bssid = {n["bssid"]: n for n in nets}
    lab = by_bssid["AA:BB:CC:11:22:33"]
    assert lab["essid"] == "LAB_Router"
    assert lab["channel"] == 6
    assert lab["signal"] == -42
    assert lab["encryption"] == "WPA2"
    assert lab["clients"] == 2, f"clientes LAB = {lab['clients']}"
    assert by_bssid["DE:AD:BE:EF:00:01"]["encryption"] == "WPA3"
    assert by_bssid["C0:FF:EE:12:34:56"]["clients"] == 1
    print("OK  airodump CSV -> 3 redes, clientes 2/0/1, cifrados WPA2/WPA3/WPA2")


def test_hashcat_status():
    line = ("STATUS 3 SPEED 1 123456 1000 EXEC_RUNTIME 1.0 CURKU 1 "
            "PROGRESS 5000 100000 RECHASH 0 1 RECSALT 0 1 REJECTED 0 UTIL -1")
    pct, speed = _parse_hashcat_status(line)
    assert pct == 5.0, f"pct = {pct}"
    assert speed is not None and "123.456" in speed, f"speed = {speed}"
    assert _parse_hashcat_status("INITIALIZING") == (None, None)
    print(f"OK  hashcat status -> pct={pct}%  speed={speed}")


def test_read_cracked():
    fd, path = tempfile.mkstemp(suffix=".txt")
    os.write(fd, b"a1b2c3*deadbeef*...:lab-password-2024\n")
    os.close(fd)
    try:
        pw = _read_cracked(path)
    finally:
        os.remove(path)
    assert pw == "lab-password-2024", f"pw = {pw}"
    assert _read_cracked("no-existe.txt") is None
    print(f"OK  read cracked -> '{pw}'")


if __name__ == "__main__":
    test_airodump_csv()
    test_hashcat_status()
    test_read_cracked()
    print("\nTODO OK")

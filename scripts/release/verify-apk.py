"""Check a signed Barfi APK before publishing it.

Usage: python3 scripts/release/verify-apk.py <apk> [expected-versionName]
Needs: pip install androguard. Checks package af.barfi.app, versionName (default: package.json's version),
versionCode = major*10000 + minor*100 + patch (android/app/build.gradle), not debuggable, alignment, signer SHA-256.
"""
import hashlib, json, os, subprocess, sys

from androguard.core.apk import APK

EXPECTED_SIGNER = "68770a2742dade61bd8ce451c07cbf5716dd0bb5d0720961cde39cf2f63a80e5"
here = os.path.dirname(os.path.abspath(__file__))
path = sys.argv[1]
name = sys.argv[2] if len(sys.argv) > 2 else json.load(open(os.path.join(here, "..", "..", "package.json")))["version"]
major, minor, patch = (int(x) for x in name.split("-")[0].split(".")[:3])
code = major * 10000 + minor * 100 + patch

try:
    from loguru import logger
    logger.remove()
except Exception:
    pass
a = APK(path)
debuggable = (a.get_attribute_value("application", "debuggable") or "false").lower() == "true"
signers = [hashlib.sha256(c.dump()).hexdigest() for c in a.get_certificates()]
align = subprocess.run([sys.executable, os.path.join(here, "zipalign_check.py"), path], capture_output=True, text=True).stdout.strip()

checks = {
    "package af.barfi.app": a.get_package() == "af.barfi.app",
    f"versionName {name}": a.get_androidversion_name() == name,
    f"versionCode {code}": str(a.get_androidversion_code()) == str(code),
    "not debuggable": not debuggable,
    "signed with the Barfi release key": signers == [EXPECTED_SIGNER],
    "alignment": align == "OK",
}
print(f"apk: {path}  size {os.path.getsize(path)} bytes  sha256 {hashlib.sha256(open(path,'rb').read()).hexdigest()}")
print(f"package {a.get_package()}  versionName {a.get_androidversion_name()}  versionCode {a.get_androidversion_code()}"
      f"  minSdk {a.get_min_sdk_version()}  targetSdk {a.get_target_sdk_version()}  debuggable {debuggable}")
print("signer SHA-256:", ", ".join(":".join(s[i:i+2] for i in range(0, 64, 2)).upper() for s in signers))
for k, ok in checks.items():
    print(("PASS " if ok else "FAIL ") + k)
sys.exit(0 if all(checks.values()) else 1)

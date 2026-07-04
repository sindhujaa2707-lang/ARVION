"""CLI: link company@arvion.demo to the company with the most projects."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.services.demo_company_portal import ensure_company_portal_user_linked

if __name__ == "__main__":
    print(ensure_company_portal_user_linked() or "Done.")

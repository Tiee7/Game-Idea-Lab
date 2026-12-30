"""Run the shared browser checks with this game's own combat replay."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from salvo_smoke import main

if __name__ == "__main__":
    main([Path(__file__).resolve().parent.name])

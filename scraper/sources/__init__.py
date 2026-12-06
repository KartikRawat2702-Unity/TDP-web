"""Modular Indian export-board scraper adapters (Spices Board, Tea Board, MPEDA)."""

from .boards import BOARD_ADAPTERS, scrape_optional_boards

__all__ = ["BOARD_ADAPTERS", "scrape_optional_boards"]
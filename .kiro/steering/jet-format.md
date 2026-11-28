---
inclusion: fileMatch
fileMatchPattern: "src/patch/**"
---

# Jet data page slots

- A data page has a row count at `format.dataPage.recordCountOffset` and a uint16 slot per row after it.
- The low 13 bits (`0x1FFF`) of a slot are the row start.
- A row ends one byte before the start of the slot before it, or at the end of the page for slot 0.
- `0x4000` alone is a live overflow pointer. It is 4 bytes: the row number, then the page number.
- `0x8000` alone is the moved copy of a row. It is never shown and never a deleted row.
- Jackcess calls `0x8000` the deleted mask because it skips such a slot when it lists rows. `TableImpl.deleteRow` sets `0x8000` and `0x4000` together, and a moved copy gets `0x8000` alone. In 550 real files, a live pointer led to every one of the 100 slots marked `0x8000` alone.
- `0xC000` (both bits) is a deleted row. On a deleted slot, `0x4000` is no overflow pointer.
- A deleted slot of 0 to 4 bytes holds nothing readable. The Jet 4 engine leaves every deleted slot at zero length, and a deleted pointer is 4 bytes.
- A deleted slot of more than 4 bytes holds the row as it was written, and the row decoder reads it.
- Jackcess and Access 97 leave deleted rows that way until the file is compacted.
- Sources: Jackcess `TableImpl.java` (`DELETED_ROW_MASK` 0x8000, `OVERFLOW_ROW_MASK` 0x4000) and mdbtools `HACKING.md`, Data Pages.

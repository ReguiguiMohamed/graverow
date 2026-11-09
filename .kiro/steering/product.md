# Access 97 Rescue

A web page that opens old Microsoft Access 97 databases (.mdb, Jet 3) in the browser and gets the
data out. Nothing is uploaded: the file is read on the user's device.

It fixes three things other free viewers get wrong:

- Pictures stored in OLE Object columns show as pictures, not as unreadable bytes.
- Text written with a non-Latin Windows code page (Arabic, Cyrillic, Greek, Hebrew, Central
  European, Thai, Japanese, Chinese, Korean) shows correctly after the user picks the code page.
- Export gives a zip with a SQLite database and a folder of image files, ready for any modern tool.

Users are people holding an old .mdb from a small business, a school, a club or a family archive,
with no copy of Access 97 left.

Out of scope: editing data, writing .mdb files, queries, forms, reports, macros, accounts, servers.

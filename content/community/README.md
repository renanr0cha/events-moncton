# Community tables

The site reads the public sheet "What's Happening in Greater Moncton" by itself every day. This folder
is the fallback for when that is not possible: the author would rather send the table, the sheet
changed shape, or it moved.

1. Ask the person who writes the table. It is their work.
2. Set the repository variable `COMMUNITY_SHEET` to `off`, so that the same list is not read twice.
3. Copy `template.txt` to a new file here, such as `2027-01.md`.
4. Paste the table below the header, in Markdown (on Reddit: the "Source" of the post, or the text
   the author sends you).
5. Commit. The next refresh reads it, credits the author and links to the post.

The columns may be in any order and the wording may change. A row that cannot be read is listed in
the job log. If more than 40% of the rows cannot be read, the whole file is refused and the job fails.

To take a table back, delete the file.

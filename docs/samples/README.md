# Sample data

**Sinov ma'lumoti, haqiqiy korxonalar emas.** Test data only: every company,
STIR and person in these files is made up. STIRs use the `999000xxx` range so
they cannot be mistaken for real ones.

## `registry-sample.csv`

A tiny company register for trying the admin's register import
(Admin panel → "Korxonalar reyestri") and the comparison on a company's
review. The first line is the header; the format is described in the main
README under "Company register".

| STIR | What it tests |
|---|---|
| 999000111 | Everything matches when a company sends `"Javlon Test" MChJ`, 2023-05-10, director Javlonbek Boboqulov, an address in Toshkent sh., Yunusobod tumani. Change the director to see a mismatch. |
| 999000222 | An ordinary active company (`XK`). |
| 999000333 | `liquidated`: the status always shows as a mismatch. |
| 999000444 | The register's director is Murod Tursunov: a company that writes another director (e.g. Aziz Rahimov) gets a mismatch. The name uses the long legal form, which still matches `"Sinov Bog'i" MChJ`. |
| 999000555 | `inactive`, and no address in the register. |
| 999000666 | No quotes around the name. |

# The style notes in the vault

Personal style data (sizes, wardrobe, preferences) lives only in the user's Obsidian health vault, in the `07_Stil/` folder, never in this plugin. The vault is a private git repository.

## Finding the vault

Check in this order and use the first that works:

1. The working directory, if it contains `01_Profil/` and `02_Tahliller/`. The finance vault also has a `01_Profil/`, so that folder alone proves nothing.
2. The path in the `HEALTH_VAULT` environment variable, if it is set and contains `01_Profil/` and `02_Tahliller/`.
3. Otherwise ask the user once for the vault path. If they have none, answer without a profile and say so.

Run `git pull` in the vault before reading; if it fails, say so in one line and go on. List `07_Stil/` with `Glob` before assuming a file exists.

## Layout

| Path | Contents |
| :- | :- |
| `07_Stil/Profil.md` | The style profile (template below). |
| `07_Stil/Gardirop.md` | The wardrobe table (template below). |
| `07_Stil/Alisverisler/YYYY-MM-DD-<item>.md` | Saved purchase and grooming decisions. Create the folder on the first save. |
| `04_Protokoller/` | Health-coach's protocols. Read the skin protocol, if there is one, before recommending a skin routine, so the two never conflict. Don't edit it: changes there go through health-coach. |

`01_Profil/Master_Profile.md` may hold height and weight; read them from there rather than asking again.

## Profile template

```markdown
# Stil profili

Son güncelleme: YYYY-MM-DD

## Yön
- Şu anki tarz: ...
- Hedef: ...
- Seçilen yol: harmanlama (köprü parçalar) / iki ayrı kapsül / henüz seçilmedi

## Ortamlar
- Okul / iş / etkinlikler / özel günler: ...

## Ölçüler
- Boy, kilo (Master_Profile'dan), üst beden, bel, boy (inseam), ayakkabı, eldiven: ... (tarih)

## Renk ve kesim
- Ten: sıcak / soğuk / nötr; kontrast: düşük / orta / yüksek
- Sevdiği renkler / kaçındığı renkler: ...
- Kesim tercihi: ...

## Alışveriş
- Ulaşabildiği mağazalar ve siteler: ...
- Kaçındığı malzemeler veya markalar: ...
```

## Wardrobe template

```markdown
# Gardırop

Son güncelleme: YYYY-MM-DD

| Kategori | Parça | Renk | Kumaş | Stil | Durum | Alış (tarih, fiyat) |
| :- | :- | :- | :- | :- | :- | :- |
| Üst | Oversize hoodie | Siyah | %80 pamuk %20 polyester | street | iyi | 2025-10, 900 TL |
```

Stil is one of `street`, `smart`, `ikisi de`. Durum is one of `yeni`, `iyi`, `yıpranmış`, `değişmeli`. The price is optional.

## Saved decision template

```markdown
# <Ürün> — YYYY-MM-DD

**Karar:** ...
**Neden:** ...
**Bütçe:** ...
**Alternatifler:** ...
**Kaynaklar:** açılmış linkler, tarih ile
```

## Writing

Show the exact rows or note and wait for a yes. After writing, `git add` the changed files, commit with a short English message, and ask before pushing.

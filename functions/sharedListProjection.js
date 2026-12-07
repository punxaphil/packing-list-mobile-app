const byRank = (a, b) => (b.rank ?? 0) - (a.rank ?? 0) || a.name.localeCompare(b.name);
const imageKey = (type, id) => `${type}/${id}`;
export const memberId = (member) => (typeof member === "string" ? member : (member?.id ?? member?.memberId));
export const assignments = (item) => (Array.isArray(item.members) ? item.members : []).filter(memberId);

export const imageRefs = (listId, items, itemIds) => ({
  packingLists: [listId],
  categories: items.map((item) => item.category),
  packItems: itemIds,
  packItem: itemIds,
});

function projectItem(id, item, members, image) {
  const assigned = assignments(item).map((member) => ({
    name: members.get(memberId(member))?.name ?? null,
    checked: (typeof member === "string" ? item.checked : member.checked) === true,
  }));
  return {
    id,
    name: item.name,
    url: item.url ?? null,
    image,
    checked:
      Array.isArray(item.members) && item.members.length
        ? assigned.length > 0 && assigned.every(({ checked }) => checked)
        : item.checked === true,
    members: assigned.filter(({ name }) => typeof name === "string"),
  };
}

function projectGroups(items, itemIds, categories, members, findImage) {
  const groups = new Map();
  items.forEach((item, index) => {
    const category = categories.has(item.category) ? item.category : null;
    const id = itemIds[index];
    const image = findImage("packItems", id) ?? findImage("packItem", id);
    const entry = { item: projectItem(id, item, members, image), rank: item.rank, name: item.name };
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(entry);
  });
  return [...groups]
    .map(([id, entries]) => ({
      id,
      name: categories.get(id)?.name ?? null,
      rank: categories.get(id)?.rank,
      image: findImage("categories", id),
      items: entries.sort(byRank).map(({ item }) => item),
    }))
    .sort((a, b) => (a.name === null ? 1 : b.name === null ? -1 : byRank(a, b)))
    .map(({ id, name, image, items }) => ({ id, name, image, items }));
}

export function projectList({ listId, list, items, itemIds, categories, members, images }) {
  const imagesByKey = new Map(images.map(({ type, typeId, url }) => [imageKey(type, typeId), url]));
  const findImage = (type, id) => imagesByKey.get(imageKey(type, id)) ?? null;
  return {
    name: list.name,
    notes: list.notes ?? "",
    dueAt: typeof list.dueAt === "number" ? list.dueAt : null,
    image: findImage("packingLists", listId),
    groups: projectGroups(items, itemIds, categories, members, findImage),
  };
}

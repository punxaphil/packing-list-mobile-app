import { translatedCopy } from "~/i18n/translatedCopy.ts";

type HomeCopy = {
  unknownUser: string;
  signOutTitle: string;
  signOutMessage: string;
  signOutCancel: string;
  signOutConfirm: string;
  loading: string;
  itemsLoading: string;
  empty: string;
  emptyItems: string;
  listHeader: string;
  detailHeader: string;
  back: string;
  listImage: string;
  avatarFallback: string;
  addItem: string;
  addItemQuick: string;
  listChanges: string;
  addItemPrompt: string;
  addItemConfirm: string;
  deleteItem: string;
  bulkEdit: string;
  removeTickedItems: string;
  removeAllMembers: string;
  noTickedItems: string;
  noAssignedMembers: string;
  bulkEditError: string;
  moveAssignments: string;
  moveAssignmentsFrom: string;
  moveAssignmentsTo: string;
  moveAssignmentsConfirm: string;
  moveAssignmentsNeedTwoMembers: string;
  newItem: string;
  listNoItems: string;
  itemSingular: string;
  itemPlural: string;
  packedSingular: string;
  packedPlural: string;
  createList: string;
  deleteList: string;
  deleteListAction: string;
  cancel: string;
  createListPrompt: string;
  createListConfirm: string;
  renameListPrompt: string;
  renameListConfirm: string;
  renameItemPrompt: string;
  renameCategoryPrompt: string;
  deleteConfirmTitle: string;
  deleteConfirmMessage: string;
  deleteIcon: string;
  dragHandleLabel: string;
  useTemplateTitle: string;
  useTemplateMessage: string;
  useTemplateYes: string;
  useTemplateNo: string;
  categoryMenuAddItem: string;
  categoryMenuSortAlpha: string;
  categoryMenuDeleteItems: string;
  duplicateItemName: string;
  duplicateCategoryName: string;
  duplicateListName: string;
  nameRequired: string;
  duplicateCopyToList: string;
  duplicateCopyToListTitle: string;
  deleteCategoryQuestionTitle: string;
  deleteCategoryQuestionMessage: string;
  keepCategory: string;
  deleteCategoryAction: string;
  withoutMembers: string;
  kitPickerTitle: string;
  kitPickerSubtitle: string;
  kitPickerAdd: string;
  kitPickerItemCount: string;
  quickStart: string;
  dragSingleColumnOnly: string;
};

export const homeCopy = translatedCopy<HomeCopy>("home");

type CommonCopy = {
  cancel: string;
  undo: string;
  ok: string;
  rank: string;
  emojiOrText: string;
  pickImage: string;
  removeImage: string;
  useText: string;
};

export const commonCopy = translatedCopy<CommonCopy>("common");

type FilterCopy = {
  title: string;
  done: string;
  itemsShowing: string;
  clear: string;
  noMatch: string;
};

export const filterCopy = translatedCopy<FilterCopy>("filter");


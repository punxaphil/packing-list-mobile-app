import i18next from "i18next";
import { useState } from "react";
import { runBusyOperation } from "~/services/busyOperation.ts";
import type { WriteDb } from "~/services/database.ts";
import { countAssignments } from "~/services/moveAssignments.ts";
import type { NamedEntity } from "~/types/NamedEntity.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { homeCopy } from "./copy.ts";
import { getBulkEditTargets } from "./itemsSectionHelpers.ts";
import { showActionSheet } from "./showActionSheet.ts";
import { useToast } from "./Toast.tsx";

type BulkAction = (items: PackItem[], report: (completed: number) => void) => Promise<void>;

export const useBulkEdit = (items: PackItem[], writeDb: WriteDb, members: NamedEntity[] = []) => {
  const [busy, setBusy] = useState(false);
  const { show: showToast } = useToast();
  const run = (targets: PackItem[], action: BulkAction, message: string, weight?: (item: PackItem) => number) =>
    runBusyOperation(
      async (report) => {
        setBusy(true);
        try {
          await action(targets, report);
        } catch {
          showToast(homeCopy.bulkEditError);
        } finally {
          setBusy(false);
        }
      },
      { message, total: targets.reduce((sum, item) => sum + (weight?.(item) ?? 1), 0), completed: 0 }
    );
  const confirm = (
    title: string,
    label: string,
    targets: PackItem[],
    action: BulkAction,
    message: string,
    weight?: (item: PackItem) => number,
    style: "default" | "destructive" = "destructive"
  ) => {
    showActionSheet(
      title,
      [
        { text: label, style, onPress: () => void run(targets, action, message, weight) },
        { text: homeCopy.cancel, style: "cancel" },
      ],
      { previewItems: targets }
    );
  };
  const openMoveAssignments = () => {
    const counts = countAssignments(items);
    const sortedMembers = [...members].sort((a, b) => b.rank - a.rank);
    const fromMembers = sortedMembers.filter((member) => (counts.get(member.id) ?? 0) > 0);
    showActionSheet(homeCopy.moveAssignmentsFrom, [
      ...fromMembers.map((from) => ({
        text: i18next.t("home.moveAssignmentsFromOption", { name: from.name, count: counts.get(from.id) ?? 0 }),
        onPress: () => {
          showActionSheet(homeCopy.moveAssignmentsTo, [
            ...sortedMembers
              .filter((member) => member.id !== from.id)
              .map((to) => ({
                text: to.name,
                onPress: () => {
                  const targets = items.filter((item) => item.members.some((member) => member.id === from.id));
                  confirm(
                    i18next.t("home.moveAssignmentsConfirmText", {
                      from: from.name,
                      to: to.name,
                      count: targets.length,
                    }),
                    homeCopy.moveAssignmentsConfirm,
                    targets,
                    (targetItems, report) => writeDb.movePackItemMembers(targetItems, from.id, to.id, report),
                    "movingMembers",
                    undefined,
                    "default"
                  );
                },
              })),
            { text: homeCopy.cancel, style: "cancel" as const },
          ]);
        },
      })),
      { text: homeCopy.cancel, style: "cancel" as const },
    ]);
  };
  const open = () => {
    if (busy) return;
    const { tickedItems, assignedItems } = getBulkEditTargets(items);
    const moveDisabledReason =
      assignedItems.length === 0
        ? homeCopy.noAssignedMembers
        : members.length < 2
          ? homeCopy.moveAssignmentsNeedTwoMembers
          : undefined;
    showActionSheet(homeCopy.bulkEdit, [
      {
        text: i18next.t("home.removeTickedItemsCount", { count: tickedItems.length }),
        shortLabel: i18next.t("actionMenu.ticked"),
        icon: "trash-can-outline",
        badge: tickedItems.length,
        disabled: tickedItems.length === 0,
        disabledReason: homeCopy.noTickedItems,
        onPress: () =>
          confirm(
            i18next.t("home.removeTickedConfirm", { count: tickedItems.length }),
            homeCopy.removeTickedItems,
            tickedItems,
            writeDb.deletePackItems,
            "removingTickedItems"
          ),
      },
      {
        text: i18next.t("home.removeAllMembersCount", { count: assignedItems.length }),
        shortLabel: i18next.t("actionMenu.members"),
        icon: "account-multiple-remove-outline",
        badge: assignedItems.length,
        disabled: assignedItems.length === 0,
        disabledReason: homeCopy.noAssignedMembers,
        onPress: () =>
          confirm(
            i18next.t("home.removeMembersConfirm", { count: assignedItems.length }),
            homeCopy.removeAllMembers,
            assignedItems,
            writeDb.removePackItemMembers,
            "removingMembers",
            (item) => item.members.length
          ),
      },
      {
        text: homeCopy.moveAssignments,
        shortLabel: i18next.t("actionMenu.switchPerson"),
        icon: "account-switch-outline",
        disabled: moveDisabledReason !== undefined,
        disabledReason: moveDisabledReason,
        onPress: openMoveAssignments,
      },
      { text: homeCopy.cancel, style: "cancel" },
    ]);
  };
  return { open, busy };
};

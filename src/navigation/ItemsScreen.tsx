import { ItemsSection } from "~/components/home/ItemsSection";
import { NoSelectionPanel } from "~/components/home/NoSelectionPanel.tsx";
import { AppLoadingState } from "~/components/shared/AppLoadingState.tsx";
import { useCategories } from "~/hooks/useCategories";
import { useImages } from "~/hooks/useImages";
import { useMembers } from "~/hooks/useMembers";
import { usePackingItems } from "~/hooks/usePackingItems";
import { useSpaceSwitchLoader } from "~/hooks/useSpaceSwitchLoader.ts";
import { AppProvider, useApp } from "~/providers/AppProvider";
import { useSpace } from "~/providers/SpaceContext.ts";
import { getAppState } from "./appState";
import { pushListChanges, pushProfile, switchToListsTab } from "./navigation";
import { ScreenFrame } from "./ScreenFrame.tsx";

function ItemsContent() {
  const { email, spaceId, lists, hasLists, listsLoading, selection } = useApp();
  const categoriesState = useCategories(spaceId);
  const membersState = useMembers(spaceId);
  const imagesState = useImages(spaceId);
  const itemsState = usePackingItems(spaceId, selection.selectedId);
  const { spaceLoading } = useSpace();
  // Categories and members shape the sections and member badges, so wait for
  // them too; otherwise they pop in after the items on tab switches.
  const loading = listsLoading || itemsState.loading || categoriesState.loading || membersState.loading || spaceLoading;
  const showLoader = useSpaceSwitchLoader(spaceId, loading);

  if (loading) return showLoader ? <AppLoadingState variant="screen" /> : null;

  if (!hasLists || !selection.hasSelection) {
    return (
      <ScreenFrame>
        <NoSelectionPanel email={email} onProfile={pushProfile} onShowLists={switchToListsTab} />
      </ScreenFrame>
    );
  }

  return (
    <ScreenFrame>
      <ItemsSection
        selection={selection}
        categoriesState={categoriesState}
        itemsState={itemsState}
        membersState={membersState}
        imagesState={imagesState}
        lists={lists}
        email={email}
        onProfile={pushProfile}
        onShowChanges={() => pushListChanges(selection.selectedId)}
      />
    </ScreenFrame>
  );
}

export function ItemsScreen() {
  const { userId, email } = getAppState();
  return (
    <ScreenFrame top>
      <AppProvider userId={userId} email={email}>
        <ItemsContent />
      </AppProvider>
    </ScreenFrame>
  );
}

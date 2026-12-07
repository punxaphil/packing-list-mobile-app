import { useMemo, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { BackButton } from "~/components/home/HeaderSides.tsx";
import { HomeHeaderFrame } from "~/components/home/HomeHeaderFrame.tsx";
import { NotesBanner } from "~/components/home/ItemsListExtras.tsx";
import { ItemsListFrame } from "~/components/home/ItemsListFrame.tsx";
import { PanelShell } from "~/components/home/PanelShell.tsx";
import { AppLoadingState } from "~/components/shared/AppLoadingState.tsx";
import { FadeScrollView } from "~/components/shared/FadeScrollView.tsx";
import { SharedListItems } from "./SharedListItems.tsx";
import { safeShareImage } from "./shareImage.ts";
import { getShareKey, type ShareKey } from "./shareLink.ts";
import { type SharedList, useSharedList } from "./useSharedList.ts";

const getHash = () => window.location.hash;
const watchHash = (callback: () => void) => {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
};

function SharedListView({ list }: { list: SharedList }) {
  const { t, i18n } = useTranslation();
  const date = list.dueAt === null ? null : new Date(list.dueAt).toLocaleDateString(i18n.language);
  return (
    <>
      <HomeHeaderFrame left={<BackButton readOnly leftImageUrl={safeShareImage(list.image)} />}>
        <span className="home-header-space-name">{t("listShare.readOnly")}</span>
        <h1 className="home-header-title">{list.name}</h1>
        {date && <span className="home-header-space-name">{t("listShare.due", { date })}</span>}
      </HomeHeaderFrame>
      <FadeScrollView style={{ flex: 1 }}>
        <ItemsListFrame>
          {list.notes && <NotesBanner notes={list.notes} />}
          {list.groups.length ? (
            <SharedListItems groups={list.groups} />
          ) : (
            <p className="items-empty items-empty-message">{t("home.emptyItems")}</p>
          )}
        </ItemsListFrame>
      </FadeScrollView>
    </>
  );
}

function SharedListContent({ shareKey }: { shareKey: ShareKey }) {
  const { t } = useTranslation();
  const state = useSharedList(shareKey);
  if (state.status === "loading") return <AppLoadingState />;
  if (state.status !== "ready") return <p role="status">{t(`listShare.${state.status}`)}</p>;
  return <SharedListView list={state.list} />;
}

export function SharedListPage() {
  const { t } = useTranslation();
  const hash = useSyncExternalStore(watchHash, getHash);
  const shareKey = useMemo(() => getShareKey(hash), [hash]);
  return (
    <main style={{ display: "flex", flex: 1, minHeight: 0 }}>
      <PanelShell>
        {shareKey ? <SharedListContent key={hash} shareKey={shareKey} /> : <p>{t("listShare.unavailable")}</p>}
      </PanelShell>
    </main>
  );
}

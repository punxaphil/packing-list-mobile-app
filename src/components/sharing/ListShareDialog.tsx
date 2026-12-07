import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { createListShare, revokeListShare, watchListShare } from "~/services/listShare.ts";
import { Button } from "../shared/Button.tsx";
import { DialogShell, DialogSingleAction } from "../shared/DialogShell.tsx";
import { FormField } from "../shared/FormField.tsx";
import { createShareUrl } from "./shareLink.ts";

type Props = { spaceId: string; listId: string; onClose: () => void };
type Action = "create" | "revoke" | "copy";

function useShareDialog({ spaceId, listId }: Props) {
  const [token, setToken] = useState<string | null>();
  const [error, setError] = useState<"load" | Action>();
  const [pending, setPending] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(
    () =>
      watchListShare(spaceId, listId, setToken, (failure) => {
        console.error(failure);
        setError("load");
        setToken(undefined);
      }),
    [spaceId, listId]
  );
  const url = token ? createShareUrl(window.location.origin, { spaceId, listId, token }) : null;
  const run = async (action: Action) => {
    setPending(true);
    setError(undefined);
    setCopied(false);
    try {
      if (action === "create") await createListShare(spaceId, listId);
      if (action === "revoke") await revokeListShare(spaceId, listId);
      if (action === "copy" && url) {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch (failure) {
      console.error(failure);
      setError(action);
    } finally {
      setPending(false);
    }
  };
  return { token, url, error, pending, copied, run };
}

export function ListShareDialog(props: Props) {
  const { t } = useTranslation();
  const { token, url, error, pending, copied, run } = useShareDialog(props);
  return (
    <DialogShell
      visible
      title={t("listShare.title")}
      onClose={props.onClose}
      actions={<DialogSingleAction label={t("common.ok")} onPress={props.onClose} />}
    >
      <p>{t("listShare.description")}</p>
      {url && (
        <FormField label={t("listShare.link")}>
          <input value={url} readOnly onFocus={(event) => event.currentTarget.select()} />
        </FormField>
      )}
      {error && <p role="alert">{t(`listShare.errors.${error}`)}</p>}
      {url && copied && <p role="status">{t("listShare.copied")}</p>}
      {url ? (
        <>
          <Button label={t("listShare.copy")} onPress={() => void run("copy")} disabled={pending} />
          <Button
            label={t("listShare.revoke")}
            variant="danger"
            onPress={() => void run("revoke")}
            disabled={pending}
          />
        </>
      ) : (
        <Button
          label={t("listShare.create")}
          variant="primary"
          onPress={() => void run("create")}
          disabled={pending || token === undefined}
        />
      )}
    </DialogShell>
  );
}

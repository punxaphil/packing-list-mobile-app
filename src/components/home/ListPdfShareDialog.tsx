import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSpace } from "~/providers/SpaceContext.ts";
import { Button } from "../shared/Button.tsx";
import { DialogShell, DialogSingleAction } from "../shared/DialogShell.tsx";
import { prepareListPdfImages } from "./listPdfImages.ts";

type PdfState = { status: "loading" | "error" } | { status: "ready"; file: File; url: string; missingImages: boolean };
function useListPdf(listId: string) {
  const { writeDb, profile } = useSpace();
  const avatarUrl = profile?.imageUrl;
  const [state, setState] = useState<PdfState>({ status: "loading" });
  useEffect(() => {
    setState({ status: "loading" });
    let cancelled = false;
    let url: string | undefined;
    const prepare = async () => {
      const [{ createListPdfFile }, list, items, categories] = await Promise.all([
        import("./createListPdfFile.ts"),
        writeDb.getPackingList(listId),
        writeDb.getPackItemsForList(listId),
        writeDb.getCategories(),
      ]);
      if (!list) throw new Error("Packing list not found");
      if (cancelled) return;
      const sources = await writeDb.getImagesForEntities([
        listId,
        ...items.flatMap(({ id, category }) => [id, category]),
      ]);
      if (cancelled) return;
      const { images, missingImages } = await prepareListPdfImages(listId, items, sources, avatarUrl);
      if (cancelled) return;
      const file = await createListPdfFile(list, items, categories, images);
      if (cancelled) return;
      url = URL.createObjectURL(file);
      setState({ status: "ready", file, url, missingImages });
    };
    void prepare().catch((error: unknown) => {
      if (cancelled) return;
      console.error("Unable to prepare packing list PDF", error);
      setState({ status: "error" });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [listId, writeDb, avatarUrl]);
  return state;
}

function PdfActions({ file, url }: { file: File; url: string }) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const data = { files: [file] };
  const share = async () => {
    setSharing(true);
    setFailed(false);
    try {
      await navigator.share(data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Unable to share packing list PDF", error);
      setFailed(true);
    } finally {
      setSharing(false);
    }
  };
  return (
    <>
      {typeof navigator.share === "function" && navigator.canShare?.(data) && (
        <Button label={t("listShare.sharePdf")} variant="primary" disabled={sharing} onPress={() => void share()} />
      )}
      <p>
        <a href={url} download={file.name}>
          {t("listShare.downloadPdf")}
        </a>
      </p>
      {failed && <p role="alert">{t("listShare.shareFailed")}</p>}
    </>
  );
}

export function ListPdfShareDialog({ listId, onClose }: { listId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const state = useListPdf(listId);
  return (
    <DialogShell
      visible
      title={t("listShare.title")}
      onClose={onClose}
      actions={<DialogSingleAction label={t("common.ok")} onPress={onClose} />}
    >
      {state.status === "loading" && <p role="status">{t("listShare.preparing")}</p>}
      {state.status === "error" && <p role="alert">{t("listShare.prepareFailed")}</p>}
      {state.status === "ready" && state.missingImages && <p role="status">{t("listShare.missingImages")}</p>}
      {state.status === "ready" && <PdfActions file={state.file} url={state.url} />}
    </DialogShell>
  );
}

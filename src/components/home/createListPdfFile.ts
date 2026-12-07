import pdfMake from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import type { NamedEntity } from "~/types/NamedEntity.ts";
import type { PackItem } from "~/types/PackItem.ts";
import { buildListPdf } from "./listPdfDocument.ts";
import type { ListPdfImages } from "./listPdfImages.ts";

pdfMake.addVirtualFileSystem(fonts);

const PDF_MIME_TYPE = "application/pdf";
const UNSAFE_FILENAME_CHARACTERS = /[<>:"/\\|?*]/g;

export async function createListPdfFile(
  list: NamedEntity,
  items: PackItem[],
  categories: NamedEntity[],
  images?: ListPdfImages
) {
  const blob = await pdfMake.createPdf(buildListPdf(list, items, categories, images)).getBlob();
  const name = list.name.replace(UNSAFE_FILENAME_CHARACTERS, "-").trim() || list.id;
  return new File([blob], `${name}.pdf`, { type: PDF_MIME_TYPE });
}

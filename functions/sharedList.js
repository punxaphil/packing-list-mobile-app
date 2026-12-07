import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { onRequest } from "firebase-functions/v2/https";
import { readSharedList, validShareKey } from "./sharedListData.js";

initializeApp();

async function handleSharedList(request, response) {
  response.set("Cache-Control", "no-store");
  if (request.method !== "POST") return response.set("Allow", "POST").sendStatus(405);
  if (!validShareKey(request.body)) return response.sendStatus(404);
  try {
    const list = await readSharedList(getFirestore(), request.body);
    return list ? response.json(list) : response.sendStatus(404);
  } catch (error) {
    logger.error("Unable to read shared packing list", error);
    return response.sendStatus(500);
  }
}

export const sharedList = onRequest({ invoker: "public", maxInstances: 10 }, handleSharedList);

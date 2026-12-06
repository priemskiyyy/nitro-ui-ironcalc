import { useEffect, useEffectEvent, useRef, useState } from "react";
import { IronCalc } from "nitro-ui-ironcalc";
import { z } from "zod";

import { SAMPLES } from "constants/SAMPLES";
import type { Opened } from "types/Opened";
import { createDocument } from "utils/createDocument";
import { messageOf } from "utils/messageOf";

/** A path the native side hands over, from a picker or another app. */
const PATH_SCHEMA = z.string().min(1);

const FIRST_SAMPLE = SAMPLES[0]?.fileName ?? "budget.xlsx";

type OpenedWorkbook = {
  opened: Opened;
  open: (path: string) => void;
  openSample: (fileName: string) => void;
  /** Shows the system's document picker, and opens the workbook picked, if any. */
  pick: () => void;
};

/** The file's name, from the end of its path. */
const fileNameOf = (path: string): string =>
  path.slice(path.lastIndexOf("/") + 1);

/**
 * The workbook on screen: the first sample when the app starts, then whichever is opened last, from the samples, the
 * picker or another app. A workbook that takes longer to open than the next one asked for is dropped.
 */
export const useOpenedWorkbook = (): OpenedWorkbook => {
  const [opened, setOpened] = useState<Opened>({
    status: "OPENING",
    fileName: FIRST_SAMPLE,
  });
  const latestOpen = useRef(0);

  const open = (path: string) => {
    const fileName = fileNameOf(PATH_SCHEMA.parse(path));
    latestOpen.current += 1;
    const thisOpen = latestOpen.current;
    setOpened({ status: "OPENING", fileName });
    IronCalc.openWorkbook(path)
      .then((workbook) => {
        if (thisOpen === latestOpen.current) {
          setOpened({
            status: "OPEN",
            document: createDocument(fileName, workbook),
          });
        }
      })
      .catch((error: unknown) => {
        if (thisOpen === latestOpen.current) {
          setOpened({ status: "FAILED", fileName, message: messageOf(error) });
        }
      });
  };

  const openReceived = useEffectEvent((path: string) => {
    open(path);
  });

  const openSample = (fileName: string) => {
    try {
      open(IronCalc.bundledFile(`samples/${fileName}`));
    } catch (error) {
      setOpened({ status: "FAILED", fileName, message: messageOf(error) });
    }
  };

  const openFirstSample = useEffectEvent(() => {
    openSample(FIRST_SAMPLE);
  });

  useEffect(() => {
    openFirstSample();
    IronCalc.onReceivedFile((path) => {
      openReceived(path);
    });
  }, []);

  return {
    opened,
    open,
    openSample,
    pick: () => {
      IronCalc.pickWorkbook()
        .then((path) => {
          if (path !== undefined) {
            open(path);
          }
        })
        .catch((error: unknown) => {
          setOpened({
            status: "FAILED",
            fileName: "",
            message: messageOf(error),
          });
        });
    },
  };
};

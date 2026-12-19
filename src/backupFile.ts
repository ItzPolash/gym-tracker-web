import { makeBackup, type BackupData } from "./backup";

type FilePickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle>;
};

export function makeBackupFile(data: BackupData): File {
  return new File(
    [JSON.stringify(makeBackup(data), null, 2)],
    "gym-track.json",
    {
      type: "application/json",
    },
  );
}

export function downloadBackup(file: File, name = file.name) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function saveBackupToFiles(file: File): Promise<string> {
  const picker = (window as FilePickerWindow).showSaveFilePicker;
  if (picker) {
    const handle = await picker.call(window, {
      suggestedName: file.name,
      types: [
        {
          description: "Gym Track backup",
          accept: { "application/json": [".json"] },
        },
      ],
    });
    const writer = await handle.createWritable();
    try {
      await writer.write(file);
      await writer.close();
    } catch (error) {
      await writer.abort().catch(() => {});
      throw error;
    }
    return `Backup saved to ${handle.name}.`;
  }

  if (navigator.share && navigator.canShare) {
    // Some share sheets accept plain text but reject JSON as a file type.
    // Both extensions contain the same versioned JSON and can be restored.
    const textFile = new File([file], "gym-track.txt", { type: "text/plain" });
    const shareFile = navigator.canShare({ files: [file] })
      ? file
      : navigator.canShare({ files: [textFile] })
        ? textFile
        : null;
    if (shareFile) {
      await navigator.share({ files: [shareFile] });
      return "Check your chosen folder in Files for the backup.";
    }
  }

  downloadBackup(file);
  return "Backup downloaded. Open Downloads in Files and move it to your chosen folder.";
}

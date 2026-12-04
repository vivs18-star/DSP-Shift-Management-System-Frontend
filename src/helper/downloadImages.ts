import axios from '@api/axios';

async function downloadAsBlob(url: string) {
  try {
    const response = await axios.get(url, {
      responseType: 'blob',
      baseURL: '' // Override default baseURL which appends /api
    });
    return response.data;
  } catch (error) {
    console.error(`Failed to download: ${url}`, error);
    throw new Error(`Failed to download: ${url}`);
  }
}

// export const blobToBase64 = (blob: Blob): Promise<string> => {
//   return new Promise((resolve, reject) => {
//     const reader = new FileReader();
//     reader.onloadend = () => resolve(reader.result as string);
//     reader.onerror = reject;
//     reader.readAsDataURL(blob);
//   });
// };

export async function downloadVisitImages(filePaths: string[]) {
  const files: {
    file: Blob;
    key: string; //filepath is always unique
  }[] = [];
  const filePathList = Array.isArray(filePaths) ? filePaths : [filePaths];

  if (!filePathList?.length) {
    return files;
  }

  for (const filePath of filePathList || []) {
    try {
      const url = filePath.startsWith('http')
        ? filePath
        : `${import.meta.env.VITE_BASE_URL}${filePath}`;
      const blob = await downloadAsBlob(url || '');
      files.push({
        file: blob,
        key: filePath //filepath is always unique
      });
    } catch (error) {
      console.error(`Failed to download: ${filePath}`, error);
    }
  }
  return files;
}

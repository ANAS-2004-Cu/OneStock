import { Platform } from 'react-native';
import { IMGBB_API_KEY } from '@/config';

/** Uploads a locally picked image to ImgBB and returns its public URL. */
export const uploadImage = async (uri: string): Promise<string> => {
  const formData = new FormData();
  if (Platform.OS === 'web') {
    formData.append('image', await (await fetch(uri)).blob());
  } else {
    formData.append('image', { uri, type: 'image/jpeg', name: 'upload.jpg' } as any);
  }

  const response = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
    method: 'POST',
    body: formData,
  });
  const data = await response.json();
  if (!data?.data?.url) {
    throw new Error(data?.error?.message || 'Image upload failed');
  }
  return data.data.url;
};

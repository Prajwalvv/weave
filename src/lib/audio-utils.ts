
/**
 * Fetches an audio file from a URL and converts it to a base64 Data URI.
 * This is used to hydrate audio data for the Sandpack iframe, which cannot access
 * local public files directly due to cross-origin restrictions.
 */
export const fetchAudioAsDataUri = async (url: string): Promise<string> => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch audio: ${response.statusText}`);
    }
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to convert blob to base64 string'));
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Error fetching audio as data URI:', error);
    return '';
  }
};

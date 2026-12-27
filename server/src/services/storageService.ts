import { supabaseAdmin } from '../config/supabase';

export class StorageService {
  private bucketName = 'attachments';

  // WYSYŁANIE PLIKU DO BAZY
  // Zapis idzie kluczem serwera: bucket nie potrzebuje wtedy polityk zapisu dla klientów.
  async uploadFile(path: string, fileBuffer: Buffer, contentType: string) {
    const { data, error } = await supabaseAdmin.storage
      .from(this.bucketName)
      .upload(path, fileBuffer, { contentType, upsert: false });

    if (error) throw error;

    // POBIERANIE PUBLICZNEGO ADRESU URL
    const { data: { publicUrl } } = supabaseAdmin.storage
      .from(this.bucketName)
      .getPublicUrl(path);

    return { path: data.path, url: publicUrl };
  }
}

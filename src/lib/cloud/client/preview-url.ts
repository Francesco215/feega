const KERNEL_TOKEN = '__vv_kernel';

export function framedPreviewOf(previewUrl: string) {
  const [path, query = ''] = previewUrl.split('?');
  const params = new URLSearchParams(query);
  params.delete(KERNEL_TOKEN);

  const rest = params.toString();
  return rest ? `${path}?${rest}` : path;
}

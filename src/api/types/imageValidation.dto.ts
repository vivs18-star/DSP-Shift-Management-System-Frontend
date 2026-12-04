export interface BlurBlankDetectRequestDTO {
  image_base64: string;
  content_type?: string;
}

export interface BlurBlankDetectResponseDTO {
  is_blank: boolean;
  is_blurry: boolean;
  is_blur_or_blank: boolean;
  placeholder_score: number;
  variance: number;
  edge_ratio: number;
  laplacian_variance: number;
  latency_ms: number;
}

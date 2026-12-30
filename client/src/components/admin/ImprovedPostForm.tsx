import "./nova-postagem.css";
import React, { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  Check, X, Upload, 
  ArrowLeft, Link as LinkIcon, 
  ChevronLeft, Crown, Plus,
  ImageIcon, Trash, Circle, 
  ExternalLink, FileImage,
  Clock, XCircle, Tag
} from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadFileToSupabase } from "@/lib/supabase";
import { Post, Category, Tag as TagType } from "@shared/schema";
import { nanoid, cn } from "@/lib/utils";
import { ImageWithFallback } from "@/components/ui/image-with-fallback";
import MediaDisplay from "@/components/MediaDisplay";
import { useToast } from "@/hooks/use-toast";
import { 
  Card, 
  CardContent
} from "@/components/ui/card";

interface PostFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: Post;
  isEdit?: boolean;
  groupPosts?: Post[];
}

// Tipo para formato de postagem que vem do banco de dados
interface DbPostFormat {
  id: number;
  name: string;
  size: string;
  orientation: string;
  is_active: boolean;
  created_at?: string;
}

// Tipo para formato de arquivo que vem do banco de dados
interface DbFileFormat {
  id: number;
  name: string;
  type: string;
  icon: string | null;
  is_active: boolean;
  created_at?: string;
}

type PostFormat = string;

interface FormatFile {
  postId?: number;
  imageFile: File | null;
  imagePreview: string | null;
  links: Array<{ provider: string; url: string; id: string }>;
}

interface PostFormData {
  title: string;
  categoryId: number | null;
  status: 'aprovado' | 'rascunho' | 'rejeitado';
  description: string | null;
  licenseType: string;
  formats: PostFormat[];
  formatFiles: Record<PostFormat, FormatFile>;
  uniqueCode: string;
  groupId?: string;
  isVisible: boolean; // Controla a visibilidade da postagem no feed
}

function linksForPost(post: Post): FormatFile["links"] {
  let links: FormatFile["links"] = [];
  for (const raw of [post.formatoData, post.formatData]) {
    if (!raw) continue;
    try {
      const data = typeof raw === "string" ? JSON.parse(raw) : raw;
      const item = Array.isArray(data)
        ? data.find(entry => (entry.formato || entry.type)?.toLowerCase() === post.formato?.toLowerCase())
        : data;
      if (!Array.isArray(item?.links)) continue;
      for (const link of item.links) {
        if (typeof link?.url === "string" && link.url.trim() && typeof link.provider === "string") {
          links.push({ id: String(link.id || nanoid()), provider: link.provider, url: link.url });
        }
      }
      break;
    } catch {
      // Posts antigos podem ter apenas a coluna canvaUrl.
    }
  }
  if (post.canvaUrl) {
    const canva = links.find(link => link.provider.toLowerCase() === "canva");
    if (canva) canva.url = post.canvaUrl;
    else links.push({ id: nanoid(), provider: "canva", url: post.canvaUrl });
  }
  return links;
}

export function ImprovedPostForm({ open, onOpenChange, initialData, groupPosts, isEdit = false }: PostFormProps) {
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const [activeTab, setActiveTab] = useState<string>("feed");

  
  // Definir o formato padrão para arquivos
  const defaultFormatFile: FormatFile = {
    imageFile: null,
    imagePreview: null,
    links: []
  };
  
  // Estado inicial do formulário com valores vazios
  const [formData, setFormData] = useState<PostFormData>({
    title: "",
    categoryId: null,
    status: "aprovado",
    description: null,
    licenseType: "premium",
    formats: [], // Não selecionar nenhum formato inicialmente
    formatFiles: {
      feed: { ...defaultFormatFile },
      cartaz: { ...defaultFormatFile },
      stories: { ...defaultFormatFile }
    },
    uniqueCode: "",
    groupId: "",
    isVisible: true // Por padrão a postagem é visível
  });

  // Referência para controlar quando o diálogo foi aberto pela última vez
  const openRef = useRef(open);
  const initialRender = useRef(true);
  
  // Buscar formatos de post
  const { data: postFormats = [] } = useQuery<DbPostFormat[]>({
    queryKey: ["/api/admin/post-formats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/post-formats");
      if (!res.ok) throw new Error("Falha ao buscar formatos de post");
      return res.json();
    }
  });
  
  // Buscar formatos de arquivo
  const { data: fileFormats = [] } = useQuery<DbFileFormat[]>({
    queryKey: ["/api/admin/file-formats"],
    queryFn: async () => {
      const res = await fetch("/api/admin/file-formats");
      if (!res.ok) throw new Error("Falha ao buscar formatos de arquivo");
      return res.json();
    }
  });

  // Buscar categorias
  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ["/api/admin/categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/categories");
      if (!res.ok) throw new Error("Falha ao buscar categorias");
      return res.json();
    }
  });

  // Criar objeto formatFiles inicial com todos os formatos disponíveis
  const createDefaultFormatFiles = () => {
    const defaultFiles: Record<string, FormatFile> = {};
    
    // Adicionando formatos dinâmicos do banco
    if (postFormats.length > 0) {
      postFormats.forEach(format => {
        if (format.is_active) {
          // Adicionar tanto maiúsculo quanto minúsculo para compatibilidade
          defaultFiles[format.name] = { ...defaultFormatFile };
          defaultFiles[format.name.toLowerCase()] = { ...defaultFormatFile };
        }
      });
    } else {
      // Fallback para formatos básicos enquanto os dados são carregados
      defaultFiles['Feed'] = { ...defaultFormatFile };
      defaultFiles['feed'] = { ...defaultFormatFile };
      defaultFiles['Stories'] = { ...defaultFormatFile };
      defaultFiles['stories'] = { ...defaultFormatFile };
      defaultFiles['Cartaz'] = { ...defaultFormatFile };
      defaultFiles['cartaz'] = { ...defaultFormatFile };
      defaultFiles['Banner'] = { ...defaultFormatFile };
      defaultFiles['banner'] = { ...defaultFormatFile };
    }
    
    return defaultFiles;
  };

  // O painel entrega um único retrato do grupo, com o formato clicado em primeiro lugar.
  useEffect(() => {
    if (!open) return;
    setStep(1);
    if (isEdit && initialData) {
      const rows = groupPosts?.length ? groupPosts : [initialData];
      const formatFiles: PostFormData["formatFiles"] = {};
      const formats = rows.map(post => {
        const format = post.formato || "Feed";
        formatFiles[format] = {
          postId: post.id,
          imageFile: null,
          imagePreview: post.imageUrl || null,
          links: linksForPost(post)
        };
        return format;
      });
      setFormData({
        title: initialData.title || "",
        categoryId: initialData.categoryId ?? null,
        description: initialData.description ?? null,
        licenseType: initialData.licenseType || (initialData.isPro ? "premium" : "free"),
        status: initialData.status === "rejeitado" ? "rejeitado" : "aprovado",
        formats, formatFiles,
        uniqueCode: initialData.uniqueCode || nanoid(),
        groupId: initialData.groupId || undefined,
        isVisible: initialData.isVisible !== false
      });
      setActiveTab(formats[0]);
    } else {
      setFormData({
        title: "", categoryId: null, status: "aprovado", description: null, licenseType: "premium",
        formats: [], formatFiles: createDefaultFormatFiles(), uniqueCode: nanoid(), groupId: nanoid(), isVisible: true
      });
      setActiveTab("feed");
    }
  }, [open, isEdit, initialData, groupPosts]);

  // Criar nova postagem
  const createPostMutation = useMutation({
    mutationFn: async (postData: Partial<Post>) => {
      const res = await apiRequest("POST", "/api/admin/posts", postData);
      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Sucesso!",
        description: "Postagem criada com sucesso.",
        variant: "default",
      });
      // Invalidar todos os caches relacionados a posts para atualização imediata
      queryClient.invalidateQueries({ queryKey: ["/api/admin/posts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/posts/feed"] });
      queryClient.invalidateQueries({ queryKey: ["/api/posts/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/artworks"] });
      // Forçar refetch dos dados mais importantes
      queryClient.refetchQueries({ queryKey: ["/api/admin/posts"] });
      queryClient.refetchQueries({ queryKey: ["/api/posts"] });
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Erro ao criar postagem",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updatePostMutation = useMutation({
    mutationFn: async (postData: { formatos: unknown[], status: PostFormData["status"] }) => {
      if (!initialData?.id) throw new Error();
      const response = await apiRequest("PATCH", `/api/admin/posts/${initialData.id}`, postData);
      const result = await response.json();
      if (result.ids?.length !== postData.formatos.length || result.status !== postData.status) throw new Error();
      return result;
    },
    onSuccess: result => {
      toast({
        title: result.status === "rascunho" ? "Rascunho salvo" : "Postagem atualizada",
        description: result.status === "aprovado" && formData.isVisible
          ? "Publicação concluída com todos os formatos." : "Alterações salvas."
      });
      for (const key of ["/api/admin/posts", "/api/posts", "/api/posts/visible"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Não foi possível atualizar a postagem",
        description: error.message.startsWith("409") ? "Os formatos mudaram. Reabra a postagem para conferir." :
          "Confira as imagens e os links de cada formato e tente novamente.",
        variant: "destructive",
      });
    }
  });

  // Manipuladores de formulário
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name: string, value: string) => {
    if (name === "categoryId") {
      // Converter para número, já que o categoryId é um número no formData
      const categoryId = parseInt(value, 10);
      console.log("CATEGORY SELECTION DEBUG:", {
        selectedValue: value,
        convertedId: categoryId,
        availableCategories: categories.map(c => ({ id: c.id, name: c.name }))
      });
      setFormData(prev => ({ ...prev, [name]: categoryId }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleFormatToggle = (format: PostFormat) => {
    if (formData.formatFiles[format]?.postId) {
      toast({ title: "Formato já vinculado", description: "Use a lista de postagens para remover um formato existente." });
      return;
    }
    setFormData(prev => {
      // Verificar se o formato já está selecionado
      const isSelected = prev.formats.includes(format);
      
      // Se o formato está sendo adicionado, garantir que ele tenha uma entrada em formatFiles
      if (!isSelected) {
        // Adicionar o formato aos selecionados
        const formats = [...prev.formats, format];
        
        // Garantir que o formato tenha uma entrada em formatFiles
        return { 
          ...prev, 
          formats,
          formatFiles: {
            ...prev.formatFiles,
            [format]: prev.formatFiles[format] || { ...defaultFormatFile }
          }
        };
      } else {
        // Remover o formato dos selecionados
        const formats = prev.formats.filter(f => f !== format);
        return { ...prev, formats };
      }
    });
  };

  // Tag-related functions removed - SEO baseado apenas no título

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, format: PostFormat) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageUpload(format, file);
    }
  };

  const handleImageUpload = async (format: PostFormat, file: File) => {
    try {
      // Criar preview para exibição imediata
      const previewUrl = URL.createObjectURL(file);
      
      setFormData(prev => ({
        ...prev,
        formatFiles: {
          ...prev.formatFiles,
          [format]: {
            ...prev.formatFiles[format],
            imageFile: file,
            imagePreview: previewUrl
          }
        }
      }));
      
      // Toast de carregamento baseado no tipo de arquivo
      const isWebM = file.type === 'video/webm';
      const isMP4 = file.type === 'video/mp4';
      const isGIF = file.type === 'image/gif';
      
      let title = "Convertendo para WebP...";
      let description = "Aguarde enquanto otimizamos sua imagem.";
      
      if (isWebM) {
        title = "Carregando vídeo WebM...";
        description = "Aguarde enquanto enviamos seu vídeo.";
      } else if (isMP4) {
        title = "Processando vídeo MP4...";
        description = "Aguarde enquanto preparamos seu vídeo.";
      } else if (isGIF) {
        title = "Processando GIF...";
        description = "Aguarde enquanto preparamos seu GIF animado.";
      }
      
      toast({ title, description });
      
      // Criar caminho personalizado para o arquivo no Supabase
      const customPath = `posts/${formData.uniqueCode}/${format}_${file.name}`;
      
      // Buscar nome da categoria para organização
      const selectedCategory = categories.find(cat => cat.id === formData.categoryId);
      const categoryName = selectedCategory?.name || 'geral';
      
      // Determinar o bucket correto baseado no tipo de arquivo
      const isVideo = file.type === 'video/webm' || file.type === 'video/mp4';
      const bucketName = isVideo ? "videos" : "images";
      
      // Upload usando a nova implementação com bucket correto
      const uploadResult = await uploadFileToSupabase(file, bucketName, customPath, categoryName);
      
      // Verificar se a URL retornada é válida
      if (uploadResult.url && uploadResult.url.startsWith('http')) {
        setFormData(prev => ({
          ...prev,
          formatFiles: {
            ...prev.formatFiles,
            [format]: {
              ...prev.formatFiles[format],
              imagePreview: uploadResult.url
            }
          }
        }));
        
        const isMP4 = file.type === 'video/mp4';
        const isWebM = file.type === 'video/webm';
        const isGIF = file.type === 'image/gif';
        
        let title = "Imagem carregada!";
        let description = "Conversão WebP concluída com sucesso.";
        
        if (isWebM) {
          title = "Vídeo WebM carregado!";
          description = "Upload concluído com sucesso.";
        } else if (isMP4) {
          title = "Vídeo carregado!";
          description = "Processamento concluído com sucesso.";
        } else if (isGIF) {
          title = "GIF carregado!";
          description = "Upload concluído com sucesso.";
        }
        
        toast({ title, description, variant: "default" });
        
        // Registrar o sucesso no console para debug
        console.log(`Imagem ${format} carregada com sucesso:`, uploadResult.url);
      } else {
        console.error("Erro no upload:", uploadResult.error);
        toast({
          title: "Erro no upload",
          description: uploadResult.error || "Não foi possível fazer upload da imagem.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Erro ao fazer upload da imagem:", error);
      toast({
        title: "Falha no upload",
        description: "Não foi possível enviar a imagem. Tente novamente.",
        variant: "destructive",
      });
    }
  };

  const handleRemoveImage = (format: PostFormat) => {
    setFormData(prev => ({
      ...prev,
      formatFiles: {
        ...prev.formatFiles,
        [format]: {
          ...prev.formatFiles[format],
          imageFile: null,
          imagePreview: null
        }
      }
    }));
  };

  const handleAddLink = (format: PostFormat) => {
    const provider = (document.getElementById(`provider-${format}`) as HTMLSelectElement)?.value || "canva";
    const url = (document.getElementById(`url-${format}`) as HTMLInputElement)?.value;
    
    if (url && url.trim()) {
      setFormData(prev => ({
        ...prev,
        formatFiles: {
          ...prev.formatFiles,
          [format]: {
            ...prev.formatFiles[format],
            links: [
              ...prev.formatFiles[format].links,
              { provider, url: url.trim(), id: nanoid() }
            ]
          }
        }
      }));
      
      // Limpar campo de URL
      if (document.getElementById(`url-${format}`)) {
        (document.getElementById(`url-${format}`) as HTMLInputElement).value = '';
      }
    }
  };

  const handleRemoveLink = (format: PostFormat, linkId: string) => {
    setFormData(prev => ({
      ...prev,
      formatFiles: {
        ...prev.formatFiles,
        [format]: {
          ...prev.formatFiles[format],
          links: prev.formatFiles[format].links.filter(link => link.id !== linkId)
        }
      }
    }));
  };

  const getFormatsWithContent = (): PostFormat[] => {
    return formData.formats.filter(format => {
      const formatFile = formData.formatFiles[format] || { ...defaultFormatFile };
      return (
        (formatFile.imagePreview !== null) || 
        formatFile.links.length > 0
      );
    });
  };

  // Navegar entre etapas
  const nextStep = () => {
    if (step === 1) {
      // Validação do passo 1
      if (!formData.title.trim()) {
        toast({
          title: "Campo obrigatório",
          description: "Informe o nome da postagem.",
          variant: "destructive",
        });
        return;
      }
      
      if (!formData.categoryId) {
        toast({
          title: "Campo obrigatório",
          description: "Selecione uma categoria.",
          variant: "destructive",
        });
        return;
      }
      
      if (formData.formats.length === 0) {
        toast({
          title: "Campo obrigatório",
          description: "Selecione pelo menos um formato de arte.",
          variant: "destructive",
        });
        return;
      }
      
      // Definir o primeiro formato selecionado como aba ativa
      if (formData.formats.length > 0) {
        setActiveTab(formData.formats[0]);
      }
      
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };
  
  const prevStep = () => {
    if (step === 2) {
      setStep(1);
    } else if (step === 3) {
      setStep(2);
    }
  };
  
  // Verificar o formulário para salvar como rascunho
  const validateAndSaveAsDraft = async () => {
    // Verificar se o título e categoria estão preenchidos
    if (formData.title.trim() === "" || formData.categoryId === null) {
      return false;
    }

    try {
      // Preparar imagem principal (pode ser vazia nesse caso)
      let mainImageUrl = "";
      for (const format of formData.formats) {
        if (formData.formatFiles[format]?.imagePreview) {
          mainImageUrl = formData.formatFiles[format].imagePreview;
          break;
        }
      }
      
      // Se não tem formatos, adicionar "feed" como padrão
      const formats = formData.formats.length > 0 ? formData.formats : ["feed"];
      
      // Preparar dados para envio como rascunho
      const formatDataJson = JSON.stringify(formats.map(format => {
        const typedFormat = format as PostFormat;
        const formatFile = formData.formatFiles[typedFormat] || formData.formatFiles[typedFormat.toLowerCase()] || { ...defaultFormatFile };
        
        console.log("SAVE DRAFT: Formato", format, "formatFile:", formatFile, "links:", formatFile.links?.length || 0);
        
        return {
          type: format,
          imageUrl: formatFile.imagePreview || "",
          links: formatFile.links || []
        };
      }));
      
      const post = {
        title: formData.title,
        categoryId: formData.categoryId,
        status: "rascunho" as const,
        description: formData.description,
        licenseType: formData.licenseType,
        formatData: formatDataJson,
        uniqueCode: formData.uniqueCode,
        groupId: formData.groupId,
        imageUrl: mainImageUrl || "",
        isVisible: formData.isVisible
      };
      
      await createPostMutation.mutateAsync(post);

      toast({
        title: "Rascunho salvo",
        description: "Sua postagem foi salva como rascunho automaticamente.",
        variant: "default",
      });
      
      return true;
    } catch (error) {
      console.error("Erro ao salvar rascunho:", error);
      return false;
    }
  };

  const handleDialogChange = async (open: boolean) => {
    if (updatePostMutation.isPending || createPostMutation.isPending) return;
    if (!open && !isEdit && formData.title.trim() && formData.categoryId !== null) {
      await validateAndSaveAsDraft();
    }
    onOpenChange(open);
  };

  const submitForm = async () => {
    try {
      // Pegue a primeira imagem disponível para usar como imageUrl principal
      let mainImageUrl = "";
      for (const format of formData.formats) {
        if (formData.formatFiles[format]?.imagePreview) {
          mainImageUrl = formData.formatFiles[format].imagePreview;
          break;
        }
      }
      
      // Caso não encontre nenhuma imagem, use uma imagem padrão ou mostre erro
      if (!mainImageUrl) {
        toast({
          title: "Erro",
          description: "É necessário fazer upload de pelo menos uma imagem",
          variant: "destructive",
        });
        return;
      }
      
      // Preparar dados dos formatos para criação de múltiplas entradas
      const formatos = formData.formats.map(format => {
        const typedFormat = format as PostFormat;
        const formatFile = formData.formatFiles[typedFormat] || formData.formatFiles[typedFormat.toLowerCase()] || { ...defaultFormatFile };
        
        // Extrair o primeiro link do Canva se existir
        const canvaLink = formatFile.links.find(link => link.provider === 'canva');
        
        // Cada formato deve usar sua própria imagem específica
        const formatImageUrl = formatFile.imagePreview;
        
        if (!formatImageUrl) {
          throw new Error(`Imagem não encontrada para o formato ${format}. Faça upload da imagem para este formato.`);
        }
        
        return {
          postId: formatFile.postId,
          formato: format,
          imageUrl: formatImageUrl, // Usar a imagem específica deste formato
          canvaUrl: canvaLink?.url || "",
          links: formatFile.links
        };
      });
      
      const post = {
        title: formData.title,
        categoryId: formData.categoryId,
        status: formData.status,
        description: formData.description,
        licenseType: formData.licenseType,
        imageUrl: mainImageUrl,
        isVisible: formData.isVisible,
        groupId: formData.groupId,
        uniqueCode: formData.uniqueCode,
        formatos: formatos // Enviar array de formatos para criação de múltiplos posts
      };
      
      if (isEdit) updatePostMutation.mutate(post);
      else createPostMutation.mutate(post);
    } catch (error) {
      toast({
        title: "Confira os formatos",
        description: error instanceof Error ? error.message : "Confira a imagem de cada formato.",
        variant: "destructive",
      });
    }
  };

  // Componente para indicador de etapas
  const StepIndicator = () => (
    <div className="flex items-center justify-center py-6 mx-auto max-w-md">
      <div className="flex flex-col items-center mx-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
          step >= 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-muted-foreground'
        }`}>
          1
        </div>
        <div className="text-sm">Informações</div>
      </div>
      
      <div className={`flex-1 h-0.5 mt-[-15px] ${step >= 2 ? 'bg-blue-500' : 'bg-gray-200'}`}></div>
      
      <div className="flex flex-col items-center mx-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
          step >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-muted-foreground'
        }`}>
          2
        </div>
        <div className="text-sm">Uploads</div>
      </div>
      
      <div className={`flex-1 h-0.5 mt-[-15px] ${step >= 3 ? 'bg-blue-500' : 'bg-gray-200'}`}></div>
      
      <div className="flex flex-col items-center mx-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
          step >= 3 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-muted-foreground'
        }`}>
          3
        </div>
        <div className="text-sm">Revisão</div>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={handleDialogChange}>
      <DialogContent className="bd-post max-w-4xl p-0">
        <DialogTitle className="sr-only">
          {step === 1 ? "Nova Postagem" : step === 2 ? "Adicionar Arquivos" : "Revisar Publicação"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Formulário para {isEdit ? "editar" : "criar"} uma nova postagem
        </DialogDescription>
        
        {/* Header com nome da etapa */}
        <div className="flex items-center justify-between border-b p-4">
          <div className="flex items-center">
            <ChevronLeft 
              className="h-5 w-5 cursor-pointer mr-2" 
              onClick={step === 1 ? () => handleDialogChange(false) : prevStep}
            />
            <h2 className="text-xl font-semibold">
              {step === 1 ? "Nova Postagem" : 
               step === 2 ? "Adicionar Arquivos" : 
               "Revisar Publicação"}
            </h2>
          </div>
        </div>
        
        {/* Indicador de etapas */}
        <div className="border-b">
          <StepIndicator />
        </div>
        
        {/* Conteúdo da etapa 1: Informações básicas */}
        {step === 1 && (
          <>
            <div className="p-6 space-y-6">
              {/* Categoria */}
              <div className="space-y-2">
                <Label htmlFor="categoryId">Categoria</Label>
                <Select
                  value={formData.categoryId?.toString() || ""}
                  onValueChange={(value) => handleSelectChange("categoryId", value)}
                >
                  <SelectTrigger id="categoryId">
                    <SelectValue placeholder="Selecione uma categoria" />
                  </SelectTrigger>
                  <SelectContent className="bd-post-options">
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id.toString()}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              {/* Nome da Postagem */}
              <div className="space-y-2">
                <Label htmlFor="title">Nome da Postagem</Label>
                <Input
                  id="title"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="Digite o nome da postagem"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                {/* Licença de Uso */}
                <div className="space-y-2">
                  <Label htmlFor="licenseType">Licença de Uso</Label>
                  <Select
                    value={formData.licenseType}
                    onValueChange={(value) => handleSelectChange("licenseType", value)}
                  >
                    <SelectTrigger id="licenseType">
                      <SelectValue>
                        {formData.licenseType === 'premium' ? (
                          <div className="flex items-center">
                            <Crown className="h-4 w-4 mr-2 text-amber-500 fill-amber-500" />
                            <span>Premium</span>
                          </div>
                        ) : (
                          <div className="flex items-center">
                            <Crown className="h-4 w-4 mr-2 text-gray-400" />
                            <span>Gratuito</span>
                          </div>
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bd-post-options">
                      <SelectItem value="premium">
                        <div className="flex items-center">
                          <Crown className="h-4 w-4 mr-2 text-amber-500 fill-amber-500" />
                          Premium
                        </div>
                      </SelectItem>
                      <SelectItem value="free">
                        <div className="flex items-center">
                          <Crown className="h-4 w-4 mr-2 text-gray-400" />
                          Gratuito
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Determine como sua arte pode ser usada.</p>
                </div>
                
                {/* Status */}
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  {isEdit && initialData?.status === "rascunho" && formData.status === "aprovado" && (
                    <p className="text-xs text-muted-foreground">
                      Ao confirmar, todos os formatos serão aprovados. Para manter o rascunho, selecione Rascunho.
                    </p>
                  )}
                  <Select
                    value={formData.status}
                    onValueChange={(value) => handleSelectChange("status", value as 'aprovado' | 'rascunho' | 'rejeitado')}
                  >
                    <SelectTrigger id="status">
                      <SelectValue>
                        {formData.status === 'aprovado' && (
                          <div className="flex items-center">
                            <Check className="h-4 w-4 mr-2 text-green-500" />
                            <span>Aprovado</span>
                          </div>
                        )}
                        {formData.status === 'rascunho' && (
                          <div className="flex items-center">
                            <Clock className="h-4 w-4 mr-2 text-amber-500" />
                            <span>Rascunho</span>
                          </div>
                        )}
                        {formData.status === 'rejeitado' && (
                          <div className="flex items-center">
                            <XCircle className="h-4 w-4 mr-2 text-red-500" />
                            <span>Rejeitado</span>
                          </div>
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bd-post-options">
                      <SelectItem value="aprovado">
                        <div className="flex items-center">
                          <Check className="h-4 w-4 mr-2 text-green-500" />
                          Aprovado
                        </div>
                      </SelectItem>
                      <SelectItem value="rascunho">
                        <div className="flex items-center">
                          <Clock className="h-4 w-4 mr-2 text-amber-500" />
                          Rascunho
                        </div>
                      </SelectItem>
                      <SelectItem value="rejeitado">
                        <div className="flex items-center">
                          <XCircle className="h-4 w-4 mr-2 text-red-500" />
                          Rejeitado
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Visibilidade no Feed */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="isVisible">Visibilidade no Feed</Label>
                  <div className="flex items-center space-x-2">
                    <div 
                      className={`w-10 h-5 rounded-full transition-colors relative ${formData.isVisible ? 'bg-blue-600' : 'bg-gray-300'}`}
                      onClick={() => setFormData(prev => ({ ...prev, isVisible: !prev.isVisible }))}
                      style={{ cursor: 'pointer' }}
                    >
                      <div 
                        className={`absolute top-0.5 w-4 h-4 bg-card rounded-full transition-transform ${formData.isVisible ? 'translate-x-5' : 'translate-x-0.5'}`}
                      ></div>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {formData.isVisible 
                    ? "A postagem será exibida no feed principal do site."
                    : "A postagem não será exibida no feed, mas ainda estará acessível por link direto."}
                </p>
              </div>
              
              {/* Tags removidas - SEO baseado apenas no título */}
              
              {/* Formatos */}
              <div className="space-y-2">
                <Label>Formatos da Postagem</Label>
                {postFormats.length === 0 ? (
                  <div className="text-sm text-muted-foreground mb-2">
                    Carregando formatos...
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {postFormats.filter(format => format.is_active).map((format) => (
                      <Button
                        key={format.id}
                        type="button"
                        variant={formData.formats.includes(format.name) ? "default" : "outline"}
                        className={cn(
                          "h-10 capitalize flex items-center gap-2",
                          formData.formats.includes(format.name) && "bg-blue-50 text-blue-800 hover:bg-blue-100"
                        )}
                        onClick={() => handleFormatToggle(format.name)}
                      >
                        {formData.formats.includes(format.name) && (
                          <Check className="h-4 w-4 text-blue-600" />
                        )}
                        <span className="capitalize">{format.name}</span>
                        <Badge 
                          variant="secondary" 
                          className="ml-1 text-xs"
                          title={`${format.size} - ${format.orientation}`}
                        >
                          {format.size}
                        </Badge>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            <div className="border-t p-4 flex justify-between items-center">
              <Button 
                type="button" 
                onClick={handleDialogChange.bind(null, false)}
                variant="outline"
              >
                Cancelar
              </Button>
              <Button 
                type="button" 
                onClick={nextStep}
                className="bg-[#1f4ed8] hover:bg-[#1f4ed8]/90"
              >
                Próximo
              </Button>
            </div>
          </>
        )}
        
        {/* Conteúdo da etapa 2: Upload de arquivos */}
        {step === 2 && (
          <>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <div className="border-b">
                <TabsList className="p-0 h-auto bg-transparent border-b-0 flex justify-center">
                  {formData.formats.map((format) => {
                    // Ícones de proporção para cada formato
                    const getFormatIcon = (formatName: string) => {
                      switch(formatName.toLowerCase()) {
                        case 'cartaz':
                          return <div className="w-4 h-6 bg-current rounded-sm mr-2" title="9:16 - Vertical" />;
                        case 'stories':
                          return <div className="w-3 h-6 bg-current rounded-sm mr-2" title="9:16 - Stories" />;
                        case 'feed':
                          return <div className="w-6 h-4 bg-current rounded-sm mr-2" title="16:9 - Horizontal" />;
                        default:
                          return <div className="w-5 h-5 bg-current rounded-sm mr-2" title="1:1 - Quadrado" />;
                      }
                    };
                    
                    return (
                      <TabsTrigger 
                        key={format} 
                        value={format} 
                        className="py-3 px-6 rounded-none capitalize data-[state=active]:border-b-2 data-[state=active]:border-[#1f4ed8] data-[state=active]:text-[#1f4ed8] data-[state=active]:shadow-none flex items-center"
                      >
                        {getFormatIcon(format)}
                        {format}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </div>
              
              <div className="p-6">
                {formData.formats.map((format) => (
                  <TabsContent key={format} value={format} className="mt-0">
                    <div className="grid grid-cols-2 gap-8">
                      {/* Área de Upload */}
                      <div>
                        <h3 className="font-medium mb-2">Upload da Arte ({format})</h3>
                        <div 
                          className="border border-dashed rounded-lg flex flex-col items-center justify-center p-8 text-center"
                          style={{
                            height: "300px",
                            width: "100%"
                          }}
                        >
                          {formData.formatFiles[format]?.imagePreview ? (
                            <div className="relative w-full h-full">
                              {(formData.formatFiles[format]?.imageFile?.type === 'video/mp4' || formData.formatFiles[format]?.imageFile?.type === 'video/webm') ? (
                                <video
                                  src={formData.formatFiles[format]?.imagePreview}
                                  autoPlay
                                  loop
                                  muted
                                  className="object-contain max-h-full max-w-full"
                                />
                              ) : (
                                <ImageWithFallback 
                                  src={formData.formatFiles[format]?.imagePreview}
                                  alt="Preview"
                                  className="object-contain max-h-full max-w-full"
                                  fallbackClassName="h-12 w-12 text-gray-300"
                                />
                              )}
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon"
                                className="absolute top-2 right-2 h-8 w-8"
                                onClick={() => handleRemoveImage(format)}
                              >
                                <Trash className="h-4 w-4" />
                              </Button>
                            </div>
                          ) : (
                            <>
                              <p className="text-sm mb-4">Clique para enviar</p>
                              <p className="text-xs text-muted-foreground mb-4">Suportado: JPG, PNG, GIF, MP4, WebM</p>
                              <input 
                                type="file"
                                id={`file-${format}`}
                                className="hidden"
                                accept="image/*,video/mp4,video/webm,.gif,.mp4,.webm"
                                onChange={(e) => handleFileChange(e, format)}
                              />
                              <Button 
                                variant="outline"
                                onClick={() => document.getElementById(`file-${format}`)?.click()}
                                className="flex items-center gap-2 bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 hover:border-blue-300"
                              >
                                <Upload className="h-4 w-4" />
                                Selecionar Arquivo
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      
                      {/* Links */}
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <h3 className="font-medium">Links da Arte</h3>
                        </div>
                        
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Extensão do Arquivo</Label>
                            <Select defaultValue="canva">
                              <SelectTrigger id={`provider-${format}`}>
                                <SelectValue placeholder="Selecione um formato" />
                              </SelectTrigger>
                              <SelectContent className="bd-post-options">
                                {fileFormats.length === 0 ? (
                                  <SelectItem value="canva">Carregando...</SelectItem>
                                ) : (
                                  fileFormats.filter(format => format.is_active).map(fileFormat => (
                                    <SelectItem key={fileFormat.id} value={fileFormat.name.toLowerCase()}>
                                      {fileFormat.name}
                                    </SelectItem>
                                  ))
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                          
                          <div className="space-y-2">
                            <Label>URL do arquivo</Label>
                            <div className="flex gap-2">
                              <Input
                                id={`url-${format}`}
                                placeholder="https://canva.com/design/1234"
                              />
                              <Button
                                type="button"
                                onClick={() => handleAddLink(format)}
                                className="bg-[#1f4ed8] hover:bg-[#1f4ed8]/90 flex items-center"
                              >
                                <Plus className="h-4 w-4 mr-1" />
                                Adicionar
                              </Button>
                            </div>
                          </div>
                          
                          {formData.formatFiles[format]?.links?.length > 0 ? (
                            <div className="space-y-2 mt-4">
                              <h4 className="text-sm font-medium">Links adicionados:</h4>
                              {formData.formatFiles[format]?.links?.map((link) => (
                                <div key={link.id} className="flex justify-between items-center bg-muted/50 p-2 rounded">
                                  <div className="flex items-center gap-2">
                                    <LinkIcon className="h-4 w-4 text-blue-600" />
                                    <div>
                                      <p className="text-sm font-medium capitalize">{link.provider}</p>
                                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                        {link.url}
                                      </p>
                                    </div>
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => handleRemoveLink(format, link.id)}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="p-8 flex flex-col items-center justify-center text-center border rounded-lg">
                              <LinkIcon className="h-10 w-10 mb-2 text-gray-300" />
                              <p className="text-sm text-muted-foreground">Nenhum link adicionado</p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </TabsContent>
                ))}
              </div>
            </Tabs>
            
            <div className="border-t p-4 flex justify-between items-center">
              <Button 
                type="button" 
                onClick={prevStep}
                variant="outline"
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </Button>
              <Button 
                type="button" 
                onClick={nextStep}
                className="bg-[#1f4ed8] hover:bg-[#1f4ed8]/90"
              >
                Próximo
              </Button>
            </div>
          </>
        )}
        
        {/* Conteúdo da etapa 3: Revisão final */}
        {step === 3 && (
          <>
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              <div className="border rounded-lg p-4">
                <h3 className="font-medium mb-2">Detalhes da Postagem</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Nome</p>
                    <p className="font-medium">{formData.title}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Categoria</p>
                    <p className="font-medium text-blue-600">
                      {categories.find(cat => cat.id === formData.categoryId)?.name || "Não definida"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Status</p>
                    <p className={`font-medium flex items-center gap-1 ${
                      formData.status === 'aprovado' ? 'text-green-600' : 
                      formData.status === 'rascunho' ? 'text-orange-500' : 
                      'text-red-500'
                    }`}>
                      {formData.status === 'aprovado' ? (
                        <>
                          <Check className="h-4 w-4" />
                          Aprovado
                        </>
                      ) : formData.status === 'rascunho' ? (
                        <>
                          <Circle className="h-4 w-4" />
                          Rascunho
                        </>
                      ) : (
                        <>
                          <X className="h-4 w-4" />
                          Rejeitado
                        </>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Licença</p>
                    <p className="font-medium flex items-center gap-1 text-amber-600">
                      {formData.licenseType === 'premium' ? (
                        <>
                          <Crown className="h-4 w-4" />
                          Premium
                        </>
                      ) : (
                        'Gratuito'
                      )}
                    </p>
                  </div>
                  {/* Tags removidas - SEO baseado apenas no título */}
                </div>
              </div>
              
              <div>
                <h3 className="font-medium mb-3">Formatos</h3>
                <div className="grid grid-cols-3 gap-4">
                  {formData.formats.map((format) => (
                    <Card key={format} className="overflow-hidden">
                      <div 
                        className="bg-muted flex items-center justify-center p-2"
                        style={{
                          height: "150px"
                        }}
                      >
                        {formData.formatFiles[format]?.imagePreview ? (
                          <MediaDisplay 
                            src={formData.formatFiles[format]?.imagePreview}
                            alt={`Preview de ${format}`}
                            className="object-contain max-h-full max-w-full"
                            autoPlay={true}
                            loop={true}
                            muted={true}
                            controls={false}
                          />
                        ) : (
                          <FileImage className="h-12 w-12 text-gray-300" />
                        )}
                      </div>
                      <CardContent className="p-3">
                        <div className="flex justify-between items-center mb-1">
                          <p className="font-medium capitalize">{format}</p>
                          <Badge variant="secondary" className="capitalize py-0 px-2 text-xs">
                            {postFormats.find(fmt => fmt.name === format)?.size || 'Personalizado'}
                          </Badge>
                        </div>
                        
                        {formData.formatFiles[format]?.links?.length > 0 ? (
                          <div className="space-y-1 mt-2">
                            <p className="text-xs text-muted-foreground">
                              {formData.formatFiles[format]?.links?.length || 0} link(s) adicionado(s):
                            </p>
                            {formData.formatFiles[format]?.links?.map((link) => (
                              <div key={link.id} className="flex items-center gap-1">
                                <ExternalLink className="h-3 w-3 text-blue-600" />
                                <a 
                                  href={link.url} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                  className="text-xs text-blue-600 hover:underline truncate"
                                >
                                  {link.provider}: {link.url.replace(/^https?:\/\//, '')}
                                </a>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-1">
                            Sem links adicionados
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
              
              <div className="text-center p-4 rounded-lg bg-blue-50 border border-blue-200">
                <p className="text-sm text-blue-800">
                  Ao publicar, esta postagem ficará disponível para todos os usuários com acesso à plataforma.
                </p>
              </div>
            </div>
            
            <div className="border-t p-4 flex justify-between items-center">
              <Button 
                type="button" 
                onClick={prevStep}
                variant="outline"
                className="flex items-center gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar
              </Button>
              <Button 
                type="button" 
                onClick={submitForm}
                className="bg-[#1f4ed8] hover:bg-[#1f4ed8]/90"
                disabled={createPostMutation.isPending || updatePostMutation.isPending}
              >
                {createPostMutation.isPending || updatePostMutation.isPending ? (
                  "Salvando..."
                ) : (
                  formData.status === "rascunho" ? "Salvar rascunho" :
                  isEdit && initialData?.status === "rascunho" && formData.status === "aprovado" && formData.isVisible
                    ? "Atualizar e publicar" : isEdit ? "Atualizar Postagem" : "Publicar Postagem"
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
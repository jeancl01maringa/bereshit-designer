import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Helmet } from "react-helmet";
import { AdminLayout } from "@/components/admin/layout/AdminLayout";
import { PageHeader } from "@/components/admin/layout/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Plus, Search, Edit, Trash2, Users, BookOpen, Play, ImagePlus, MoreHorizontal, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { uploadFileToSupabase } from "@/lib/supabase";
import { apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Course } from "@shared/schema";

interface CourseWithStats extends Course {
  moduleCount: number;
  lessonCount: number;
  enrollmentCount: number;
}

export default function CursosPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [editor, setEditor] = useState<CourseWithStats | "new" | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<CourseWithStats | null>(null);

  // Buscar cursos
  const { data: courses = [], isLoading, isError, refetch } = useQuery<CourseWithStats[]>({
    queryKey: ["/api/admin/courses"],
    refetchOnMount: "always",
  });

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("editar");
    const course = courses.find(c => String(c.id) === id);
    if (course) {
      setEditor(course);
      history.replaceState(history.state, "", location.pathname);
    }
  }, [courses]);

  // Filtrar cursos por termo de busca
  const filteredCourses = courses.filter(course =>
    course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    course.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  function refreshCourses() {
    queryClient.invalidateQueries({ queryKey: ["/api/admin/courses"] });
    queryClient.invalidateQueries({ queryKey: ["/api/courses"] });
  }

  // Mutation para excluir curso
  const deleteCourseMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/courses/${id}`);
    },
    onSuccess: () => {
      refreshCourses();
      setIsDeleteDialogOpen(false);
      setSelectedCourse(null);
      toast({
        title: "Curso excluído!",
        description: "O curso foi excluído com sucesso.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao excluir curso",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Mutation para toggle status do curso
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const response = await apiRequest("PUT", `/api/admin/courses/${id}`, { isActive });
      return response.json();
    },
    onSuccess: () => {
      refreshCourses();
      toast({
        title: "Status atualizado!",
        description: "O status do curso foi atualizado com sucesso.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao atualizar status",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const openDeleteDialog = (course: CourseWithStats) => {
    setSelectedCourse(course);
    setIsDeleteDialogOpen(true);
  };

  const handleManageModules = (courseId: number) => {
    setLocation(`/admin/cursos/${courseId}/modulos`);
  };

  const getStatusColor = (isActive: boolean) => {
    return isActive ? 'bg-green-100 text-green-800' : 'bg-muted text-foreground';
  };

  return (
    <AdminLayout>
      <Helmet>
        <title>Cursos - Admin</title>
      </Helmet>

      <PageHeader 
        title="Gerenciar Cursos" 
        subtitle="Crie e gerencie cursos da plataforma" 
      />

      {/* Barra de ações */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar cursos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm course-search"
          />
        </div>
        <Button onClick={() => setEditor("new")}>
          <Plus className="h-4 w-4" /> Novo Curso
        </Button>
      </div>

      {/* Tabela de cursos */}
      <Card>
        <CardHeader>
          <CardTitle>Lista de Cursos</CardTitle>
          <CardDescription>
            Gerencie todos os cursos da plataforma
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isError ? (
            <div role="alert" className="flex flex-wrap items-center justify-center gap-3 text-sm">
              Não foi possível carregar os cursos.
              <Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>
            </div>
          ) : isLoading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-16 bg-muted rounded animate-pulse"></div>
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Curso</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Módulos</TableHead>
                  <TableHead>Aulas</TableHead>
                  <TableHead>Com acesso</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCourses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      Nenhum curso encontrado
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCourses.map((course) => (
                    <TableRow key={course.id}>
                      <TableCell>
                        <div className="space-y-1">
                          <button className="flex items-center gap-3 font-medium text-left hover:text-blue-500" onClick={() => handleManageModules(course.id)}>
                            {course.coverImage && (
                              <img alt="" loading="lazy" className="h-10 w-16 rounded-md object-cover"
                                src={course.coverImage.replace(/(\/catalogo\/v2\/[a-f0-9]{64})\.webp$/, "$1-160.webp")}
                                onError={event => {
                                  if (event.currentTarget.getAttribute("src") !== course.coverImage)
                                    event.currentTarget.src = course.coverImage!;
                                }} />
                            )}
                            {course.title}
                          </button>
                          {course.shortDescription && (
                            <div className="text-sm text-muted-foreground">
                              {course.shortDescription}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge className={getStatusColor(course.isActive)}>
                            {course.isActive ? 'Ativo' : 'Inativo'}
                          </Badge>
                          <Switch
                            checked={course.isActive}
                            onCheckedChange={(checked) => {
                              toggleStatusMutation.mutate({ id: course.id, isActive: checked });
                            }}
                            disabled={toggleStatusMutation.isPending}
                          />
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <BookOpen className="h-4 w-4 text-muted-foreground" />
                          {course.moduleCount}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Play className="h-4 w-4 text-muted-foreground" />
                          {course.lessonCount}
                        </div>
                      </TableCell>
                      <TableCell>
                        <a className="inline-flex items-center gap-1 hover:text-blue-500" href={`/admin/cursos/${course.id}/modulos#usuarios`} title="Ver usuários com acesso">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          {course.enrollmentCount}
                        </a>
                      </TableCell>
                      <TableCell>
                        {course.createdAt ? format(new Date(course.createdAt), 'dd/MM/yyyy', { locale: ptBR }) : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <span className="sr-only">Abrir menu</span>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setEditor(course)}>
                              <Edit className="h-4 w-4 mr-2" />
                              Configurações do curso
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleManageModules(course.id)}>
                              <BookOpen className="h-4 w-4 mr-2" />
                              Editar conteúdo e bônus
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a href={`/admin/cursos/${course.id}/modulos#usuarios`}>
                                <Users className="h-4 w-4 mr-2" />
                                Ver usuários
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              onClick={() => openDeleteDialog(course)}
                              className="text-red-600"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {editor && (
        <CourseEditor
          course={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setSearchTerm("");
            setEditor(null);
            refreshCourses();
          }}
        />
      )}

      {/* Dialog de confirmação de exclusão */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir curso</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o curso "{selectedCourse?.title}"? 
              Esta ação não pode ser desfeita e todos os módulos e aulas serão removidos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => selectedCourse && deleteCourseMutation.mutate(selectedCourse.id)}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleteCourseMutation.isPending ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

type CourseEditorProps = {
  course: CourseWithStats | null;
  onClose: () => void;
  onSaved: () => void;
};

function CourseEditor({ course, onClose, onSaved }: CourseEditorProps) {
  const { toast } = useToast();
  const [cover, setCover] = useState<File | null>(null);
  const [savedCover, setSavedCover] = useState(course?.coverImage || "");
  const [preview, setPreview] = useState("");
  const [fileError, setFileError] = useState("");
  const [active, setActive] = useState(course?.isActive ?? true);

  useEffect(() => {
    if (!cover) return;
    const url = URL.createObjectURL(cover);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);

  const save = useMutation({
    mutationFn: async (fields: FormData) => {
      const title = String(fields.get("title") ?? "").trim();
      if (!title) throw new Error("Informe o título do curso.");
      let coverImage = savedCover;
      if (cover) {
        const result = await uploadFileToSupabase(cover, "images", "courses/" + cover.name);
        if (!result.url) throw new Error("Não foi possível enviar a capa. Confira a imagem e tente novamente.");
        coverImage = result.url;
        setSavedCover(coverImage);
        setCover(null);
      }
      try {
        const path = course ? `/api/admin/courses/${course.id}` : "/api/admin/courses";
        await apiRequest(course ? "PUT" : "POST", path, {
          title,
          shortDescription: fields.get("shortDescription"),
          description: fields.get("description"),
          coverImage: coverImage || null,
          isActive: active,
        });
      } catch {
        throw new Error("Não foi possível salvar o curso. Tente novamente.");
      }
    },
    onSuccess: () => {
      onSaved();
      toast({ title: course ? "Curso atualizado!" : "Curso criado!" });
    },
  });

  function selectFile(file: File) {
    setFileError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFileError("Escolha uma imagem PNG, JPG ou WebP.");
      return;
    }
    setCover(file);
  }

  const image = cover ? preview : savedCover;
  return (
    <Dialog open onOpenChange={open => { if (!open && !save.isPending) onClose(); }}>
      <DialogContent className="bd-admin course-editor max-w-2xl">
        <DialogHeader>
          <DialogTitle>{course ? "Editar curso" : "Criar novo curso"}</DialogTitle>
          <DialogDescription>Preencha as informações básicas do curso.</DialogDescription>
        </DialogHeader>
        <form onSubmit={event => {
          event.preventDefault();
          if (!save.isPending) save.mutate(new FormData(event.currentTarget));
        }}>
          <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
            <div>
              <Label htmlFor="title">Título do curso</Label>
              <Input name="title" id="title" required defaultValue={course?.title} placeholder="Ex. Kit de mídias para igrejas" />
            </div>
            <div>
              <Label htmlFor="shortDescription">Descrição curta</Label>
              <Input name="shortDescription" id="shortDescription" defaultValue={course?.shortDescription ?? ""} placeholder="Descrição que aparece nos cartões" />
            </div>
            <div>
              <Label htmlFor="description">Descrição completa</Label>
              <Textarea name="description" id="description" rows={3} defaultValue={course?.description ?? ""} placeholder="Descrição detalhada do curso" />
            </div>
            <div>
              <Label htmlFor="course-cover">Capa do curso</Label>
              <div className="flex items-center gap-2">
                <label className="course-upload" htmlFor="course-cover">
                  <input className="sr-only" type="file" id="course-cover" accept="image/png,image/jpeg,image/webp"
                    onChange={event => {
                      const file = event.currentTarget.files?.[0];
                      if (file) selectFile(file);
                      event.currentTarget.value = "";
                    }} />
                  {image ? <img className="h-14 w-24 rounded-md object-cover" src={image} alt="Prévia da capa" />
                    : <ImagePlus className="h-6 w-6 text-muted-foreground" />}
                  <span className="text-sm font-medium">
                    {image ? "Trocar capa" : "Escolher imagem"}
                    <span className="block text-xs font-normal text-muted-foreground">PNG, JPG ou WebP</span>
                  </span>
                </label>
                {(image || fileError) && <Button type="button" variant="ghost" size="icon" aria-label="Remover capa"
                  onClick={() => { setCover(null); setSavedCover(""); setFileError(""); }}>
                  <X />
                </Button>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="isActive" checked={active} onCheckedChange={setActive} />
              <Label htmlFor="isActive">Curso ativo</Label>
            </div>
            {(fileError || save.error) && <p role="alert" className="text-sm text-red-400">{fileError || save.error?.message}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={!!fileError || save.isPending}>
                {save.isPending ? (cover ? "Enviando capa…" : "Salvando…") : (course ? "Salvar alterações" : "Criar curso")}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

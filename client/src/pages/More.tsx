import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { useSupportNumber } from "@/hooks/use-support-number";

export default function More() {
  const { whatsappUrl } = useSupportNumber()
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-serif font-bold text-center mb-10">Mais Informações</h1>

      <Tabs defaultValue={new URLSearchParams(window.location.search).get("aba")==="faq"?"faq":"about"} className="max-w-3xl mx-auto">
        <TabsList className={whatsappUrl ? "grid w-full grid-cols-3" : "grid w-full grid-cols-2"}>
          <TabsTrigger value="about">Sobre Nós</TabsTrigger>
          <TabsTrigger value="faq">Perguntas Frequentes</TabsTrigger>
          {whatsappUrl && <TabsTrigger value="contact">Contato</TabsTrigger>}

        </TabsList>

        <TabsContent value="about" className="mt-6">
          <Card>
            <CardContent className="p-6">
              <h2 className="text-2xl font-medium mb-4">Sobre o Bereshit Designer</h2>
              <p className="mb-4">
                O Bereshit Designer reúne artes editáveis para cultos, eventos e projetos da igreja.
              </p>
              <p>
                Encontre um modelo por tema e personalize as informações para a sua comunidade.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="faq" className="mt-6">
          <Card>
            <CardContent className="p-6 space-y-4">
              <div>
                <h3 className="text-lg font-medium">Como funciona a assinatura?</h3>
                <p className="text-muted-foreground">Nossa assinatura dá acesso ilimitado a todos os templates e atualizações mensais.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium">Preciso saber design para usar os templates?</h3>
                <p className="text-muted-foreground">Não! Nossos templates são fáceis de editar mesmo sem conhecimento prévio.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium">Posso editar no celular?</h3>
                <p className="text-muted-foreground">Sim, todos os nossos templates podem ser editados em dispositivos móveis.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>


        {whatsappUrl && <TabsContent value="contact">
          <Card><CardContent className="p-6">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">Falar com o suporte pelo WhatsApp</a>
          </CardContent></Card>
        </TabsContent>}
      </Tabs>
    </div>
  );
}

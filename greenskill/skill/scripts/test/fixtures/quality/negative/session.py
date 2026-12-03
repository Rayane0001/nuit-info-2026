class RenderSession:
    def execute(self, command):
        return command.render()

def render(commands):
    session = RenderSession()
    for command in commands:
        draw(session.execute(command))

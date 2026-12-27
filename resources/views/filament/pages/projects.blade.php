<x-filament-panels::page>
    @vite('resources/css/projects.css')
    <div class="portal">
        <livewire:project-directory :mode="$mode" :embedded="true" />
    </div>
</x-filament-panels::page>

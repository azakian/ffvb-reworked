import { Component, computed, debounced, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import MiniSearch from 'minisearch';
import { tap } from 'rxjs';
import { getExplorer as buildExplorer } from './team-explorer.search';
import { TeamExplorerRepository, TeamExplorerSupabaseProvider } from './teams.repository';

@Component({
  selector: 'app-team-explorer',
  standalone: true,
  imports: [FormsModule, RouterLink],
  styleUrl: './team-explorer.scss',
  templateUrl: './team-explorer.component.html',
  providers: [{ provide: TeamExplorerRepository, useClass: TeamExplorerSupabaseProvider }],
})
export class TeamExplorerComponent {
  readonly #teamsRepository = inject(TeamExplorerRepository);

  readonly explorer = buildExplorer();
  readonly teamsExplorerResource = rxResource({
    stream: () =>
      this.#teamsRepository.getTeams().pipe(
        tap((teams) => {
          this.explorer.addAll(teams);
        }),
      ),
  });

  readonly clue = signal<string>('');
  readonly debouncedClue = debounced(this.clue, 300);

  readonly filteredOptions = computed(() => {
    const _clue = this.debouncedClue.value().trim().normalize().toLocaleLowerCase();
    const _search = !_clue ? MiniSearch.wildcard : _clue;

    return this.explorer.search(_search).map((result) => ({
      id: result.id,
      name: result['name'],
      poolName: result['poolName'],
      url: result['url'],
    }));
  });

  clearSearch(): void {
    this.clue.set('');
  }
}
